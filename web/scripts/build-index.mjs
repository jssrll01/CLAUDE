import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(web, "..");
const out = join(web, "public", "data");
const FOLDERS = ["ULTRA SKILLS", "PRODUCTION PROMPTS", "PROMPTS", "3D PROMPT LIBRARY"];
const ZIPS = join(repo, "ULTRA SKILLS", "SKILLS ZIP VERSIONS");
const SECRETS = {
  "private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  "AWS key": /\bAKIA[0-9A-Z]{16}\b/,
  "GitHub token": /\b(ghp|gho|ghs)_[A-Za-z0-9]{36}\b|\bgithub_pat_\w{60,}/,
  "API secret key": /\bsk-[A-Za-z0-9_-]{32,}|\bsk_live_[A-Za-z0-9]{20,}/,
  "Google key": /\bAIza[0-9A-Za-z_-]{35}/,
  "Slack token": /\bxox[baprs]-[A-Za-z0-9-]{20,}/,
  "JWT": /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/,
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const isText = (name) => /\.(txt|md)$/i.test(name);

function fail(message) {
  rmSync(out, { recursive: true, force: true });
  throw new Error(`${message} Nothing was published.`);
}
function scan(text, where) {
  for (const [label, pattern] of Object.entries(SECRETS)) {
    if (pattern.test(text)) fail(`Possible ${label} in ${where}.`);
  }
}
// Symlinks and dotfiles are never followed or published.
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith(".")) return [];
    const path = join(dir, e.name);
    if (e.isDirectory()) return walk(path);
    return e.isFile() && isText(e.name) ? [path] : [];
  });
}
// Opens every zip entry: only text files without secrets may be published.
function checkZip(buf, label) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) fail(`${label} is not a readable zip.`);
  const total = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  if (total === 0xffff || at === 0xffffffff) fail(`${label} uses ZIP64, which isn't supported.`);
  let count = 0;
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) fail(`${label} is damaged.`);
    const flags = buf.readUInt16LE(at + 8);
    const method = buf.readUInt16LE(at + 10);
    const packed = buf.readUInt32LE(at + 20);
    const nameLength = buf.readUInt16LE(at + 28);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString("utf8", at + 46, at + 46 + nameLength);
    at += 46 + nameLength + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    if (name.endsWith("/")) continue;
    if (name.split("/").some((part) => part.startsWith(".")) || !isText(name)) {
      fail(`${label} contains a file that isn't allowed: ${name}.`);
    }
    if (flags & 1 || (method !== 0 && method !== 8)) fail(`Can't check ${name} inside ${label}.`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + packed);
    scan((method === 8 ? inflateRawSync(raw) : raw).toString("utf8"), `${label} > ${name}`);
    count++;
  }
  return count;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "files"), { recursive: true });

const ids = new Set();
const search = {};
const folders = FOLDERS.map((folder) => {
  const root = join(repo, folder);
  const files = walk(root).sort().map((path) => {
    const rel = relative(root, path);
    const text = readFileSync(path, "utf8");
    scan(text, `${folder}/${rel}`);
    const id = `${slug(folder)}--${slug(rel.replace(/\.(txt|md)$/i, ""))}`;
    if (ids.has(id)) fail(`Two files share the id ${id}.`);
    ids.add(id);
    search[id] = text;
    writeFileSync(join(out, "files", `${id}.txt`), text);
    const preview = text.split("\n").map((l) => l.replace(/^[\s/#*-]+/, "").trim())
      .filter(Boolean).slice(0, 3).join(" ").slice(0, 140);
    return { id, path: rel, name: rel.split("/").pop(), size: Buffer.byteLength(text), preview };
  });
  return { id: slug(folder), name: folder, files };
});

const version = (name) => name.match(/V(\d+(?:\.\d+)*)\.zip$/i)?.[1];
const newest = (existsSync(ZIPS) ? readdirSync(ZIPS, { withFileTypes: true }) : [])
  .filter((e) => e.isFile() && version(e.name))
  .map((e) => e.name)
  .sort((a, b) => version(b).localeCompare(version(a), "en", { numeric: true }))[0];
let zip = null;
if (newest) {
  const buf = readFileSync(join(ZIPS, newest));
  zip = { name: newest, version: version(newest), size: buf.length, count: checkZip(buf, newest) };
  writeFileSync(join(out, newest), buf);
}

writeFileSync(join(out, "index.json"), JSON.stringify({ folders, zip }));
writeFileSync(join(out, "search.json"), JSON.stringify(search));
console.log(`OK: indexed ${ids.size} files, zip ${zip ? `${zip.name} (${zip.count} files)` : "none"}`);
