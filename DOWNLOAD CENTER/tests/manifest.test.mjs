import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { buildManifest, compareVersions, diffEntries, parseVersion, repoDir, skillKey } from '../scripts/manifest.mjs';
import { formatBytes, safeZipUrl } from '../src/lib/format.js';

test('versions parse and sort numerically', () => {
  assert.equal(parseVersion('ULTRA_SKILLS_V1.2.0.zip'), '1.2.0');
  assert.equal(parseVersion('skills.zip'), null);
  assert.ok(compareVersions('1.10.0', '1.9.0') > 0);
});
test('every release matches its file on disk', () => {
  for (const r of buildManifest().releases) assert.equal(r.size, statSync(join(repoDir, r.path)).size);
});
test('sizes format', () => {
  assert.equal(formatBytes(512), '512 bytes');
  assert.equal(formatBytes(247166), '241 KB'.replace('241', '241.4'));
});
test('unsafe paths are rejected', () => {
  const base = 'https://u.github.io/repo/';
  assert.equal(safeZipUrl('a b/x_V1.0.zip', base), base + 'a%20b/x_V1.0.zip');
  for (const bad of ['../x.zip', '//evil.com/x.zip', 'javascript:x.zip', '/x.zip', 'x.exe'])
    assert.throws(() => safeZipUrl(bad, base));
});
test('guide is read from the skill files', () => {
  const { guide, releases } = buildManifest();
  assert.ok(guide.recipes.length && guide.commands.length);
  for (const e of releases[0].entries) assert.ok(guide.skills[skillKey(e.name)], `no description for ${e.name}`);
});
test('release differences are found by content', () => {
  const d = diffEntries([{ name: 'a', crc: 2 }, { name: 'b', crc: 1 }], [{ name: 'a', crc: 1 }, { name: 'c', crc: 1 }]);
  assert.deepEqual(d, { added: ['b'], updated: ['a'], removed: ['c'] });
});
