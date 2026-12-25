// Scans the repository for versioned ZIP files and writes their real metadata.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const repoDir = resolve(appDir, '..');
const SKIP = new Set(['node_modules', 'dist', '.git', '.github', 'DOWNLOAD CENTER']);

export const parseVersion = (name) => name.match(/(?:^|[_\-\s])v?(\d+(?:\.\d+)+)(?=\.zip$|[_\-\s(])/i)?.[1] ?? null;
export const compareVersions = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
};

// Reads the ZIP central directory (no dependency needed).
export function listEntries(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a valid ZIP');
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error('corrupt central directory');
    const size = buf.readUInt32LE(at + 24);
    const crc = buf.readUInt32LE(at + 16);
    const [n, e, c] = [28, 30, 32].map((o) => buf.readUInt16LE(at + o));
    const name = buf.toString('utf8', at + 46, at + 46 + n);
    if (!name.endsWith('/')) out.push({ name, size, crc });
    at += 46 + n + e + c;
  }
  return out;
}

export const skillKey = (name) => name.replace(/^.*\//, '').replace(/\.txt$/i, '').toUpperCase()
  .replace(/SKILLS|[^A-Z0-9]/g, '');

const section = (text, heading) => text.split(/^\/\/(?=\S)/m).find((s) => s.startsWith(heading))?.split('\n').slice(1) ?? [];
const bullets = (lines) => lines.map((l) => l.match(/^ - (.+?): (.+)$/)).filter(Boolean);
const upperFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function parseBrain(text) {
  const skills = Object.fromEntries(bullets(section(text, 'SKILL INDEX'))
    .map(([, name, about]) => [skillKey(name), upperFirst(about.replace(/^ALWAYS\. /, 'Always loaded. '))]));
  skills[skillKey('BRAIN')] ??= 'Read first. Decides which other skill files Claude needs.';
  const recipes = bullets(section(text, 'TASK RECIPES'))
    .filter(([, task]) => !task.startsWith('Small question'))
    .map(([, task, loads]) => ({ task, loads }));
  return { skills, recipes };
}

export function parseCommands(text) {
  const groups = [];
  let command;
  for (const line of text.split('\n')) {
    const head = line.match(/^\/\/\d+\.\s*(.+?)\s*$/);
    const name = line.match(/^ - `(\/[^`]+)`/);
    const about = line.match(/^\s{3}- (.+)$/);
    if (head) {
      const title = upperFirst(head[1].toLowerCase()).replace('ui/ux', 'UI/UX').replace(/\bqa\b/, 'QA');
      groups.push({ title, commands: [] });
    } else if (name && groups.length) {
      command = { name: name[1], about: '' };
      groups.at(-1).commands.push(command);
    } else if (about && command && !command.about) {
      command.about = about[1].replace(/\*\*|`/g, '');
    }
  }
  return groups.filter((g) => g.commands.length);
}

// What differs between a release and the one before it, read from the archives.
export function diffEntries(now, before) {
  const old = new Map(before.map((e) => [e.name, e.crc]));
  const names = new Set(now.map((e) => e.name));
  return {
    added: now.filter((e) => !old.has(e.name)).map((e) => e.name),
    updated: now.filter((e) => old.has(e.name) && old.get(e.name) !== e.crc).map((e) => e.name),
    removed: before.filter((e) => !names.has(e.name)).map((e) => e.name),
  };
}

function readGuide(root) {
  const read = (file) => {
    try { return readFileSync(join(root, 'ULTRA SKILLS', file), 'utf8').replace(/\r/g, ''); }
    catch (e) { if (e.code !== 'ENOENT') throw e; console.warn(`Not found: ${file}`); return ''; }
  };
  return { ...parseBrain(read('BRAIN SKILLS.txt')), commands: parseCommands(read('COMMAND SKILLS.txt')) };
}

function findZips(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.isDirectory()) return SKIP.has(d.name) ? [] : findZips(join(dir, d.name));
    return d.isFile() && /\.zip$/i.test(d.name) ? [join(dir, d.name)] : [];
  });
}

export function buildManifest(root = repoDir, notes = {}) {
  const releases = findZips(root).flatMap((file) => {
    const path = relative(root, file).split(sep).join('/');
    const filename = path.split('/').pop();
    const version = parseVersion(filename);
    if (!version) { console.warn(`Skipped (no version in name): ${path}`); return []; }
    const buf = readFileSync(file);
    if (buf.subarray(0, 40).toString().startsWith('version https://git-lfs'))
      throw new Error(`${path} is a Git LFS pointer, not the archive`);
    const entries = listEntries(buf);
    const info = notes[filename] ?? {};
    return [{ version, filename, path, size: buf.length,
      sha256: createHash('sha256').update(buf).digest('hex'),
      unpackedSize: entries.reduce((s, e) => s + e.size, 0), entries,
      date: info.date ?? null, notes: info.notes ?? [] }];
  }).sort((a, b) => compareVersions(b.version, a.version));
  const seen = new Set();
  for (const r of releases) {
    if (seen.has(r.version)) throw new Error(`Two ZIPs claim version ${r.version}`);
    seen.add(r.version);
  }
  if (!releases.length) throw new Error('No versioned ZIP files found in the repository');
  releases.forEach((r, i) => {
    r.changes = releases[i + 1] ? { since: releases[i + 1].version, ...diffEntries(r.entries, releases[i + 1].entries) } : null;
  });
  return { repository: process.env.GITHUB_REPOSITORY ?? null, releases, guide: readGuide(root) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const notes = JSON.parse(readFileSync(join(appDir, 'releases.json'), 'utf8'));
  const manifest = buildManifest(repoDir, notes);
  mkdirSync(join(appDir, 'src/generated'), { recursive: true });
  writeFileSync(join(appDir, 'src/generated/manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(manifest.releases.map((r) => `${r.version}  ${r.size} bytes  ${r.path}`).join('\n'));
}
