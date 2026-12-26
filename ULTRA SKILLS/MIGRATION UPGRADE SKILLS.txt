# MIGRATION UPGRADE SKILLS
Checked: 2026-12-26. Always read the official upgrade guide for the exact versions; this file gives the method, not every breaking change.

## Purpose
Move between framework, library, runtime or platform versions without losing features or data. A verified result: new version running, same behavior, tested rollback.

## Scope & Triggers
- **Use when:** major upgrade, deprecation warnings, end-of-life runtime, switching library, CommonJS to ESM, JS to TypeScript, breaking data change.
- **Do NOT use when:** routine patch updates (DEPENDENCY MANAGEMENT), tidying without version change (TECHNICAL DEBT).

## 1. Non-Negotiable Guardrails
- Never migrate unless the user asks or approves.
- Never upgrade and add features in the same commit.
- Work on a branch with a tag to return to.
- One major version step at a time when the guide requires it.
- Back up data before any schema or data migration, and confirm restore works.
- Never claim an API exists in the new version from memory; check the guide or the installed types.

## 2. Standard Workflow
1. **Inventory:** current versions and features in use.
2. **Research:** official guide, changelog, plugin compatibility, minimum runtime.
3. **Plan:** steps, risks, rollback, what will be tested. Get approval.
4. **Baseline:** green build, tests, list of key user flows, bundle size.
5. **Prepare:** update to latest minor of the current major; fix deprecation warnings.
6. **Upgrade:** bump, run codemod, review diff, fix errors.
7. **Verify:** build, types, tests, flows, mobile.
8. **Release:** preview first, monitor, keep rollback.

## 3. Inventory Paste
```sh
node -v; npm -v
npm ls --depth=0
npm outdated
git status --short; git log --oneline -5
ls; cat package.json
```
Safety point:
```sh
git switch -c upgrade/next-major
git tag pre-upgrade
```
Go back: `git switch main`, then `npm ci`.

## 4. Reading A Migration Guide
For each breaking change record:
| Change | Do we use it? (grep) | Fix | Codemod? | Risk |
Search the project before assuming:
```sh
grep -rnE "oldApi|OldComponent" src
```
Also check: default behavior changes (silent, the most dangerous), removed config keys, peer dependency ranges, Node and browser minimums.

## 5. Codemods
Run on a clean commit so the diff is only the tool's work, then review it.
| Project | Tool (confirm in the current guide) |
|---|---|
| Next.js | `npx @next/codemod@latest upgrade latest` |
| React 19 | `npx codemod@latest react/19/migration-recipe` |
| Tailwind 3 to 4 | `npx @tailwindcss/upgrade` |
| Svelte 4 to 5 | `npx sv migrate svelte-5` |
| Angular | `ng update` |
Codemods miss dynamic and unusual code. Some need native binaries that may fail in Acode; run them in CI or on a desktop, or edit by hand.

## 6. Order Of Upgrades
1. Runtime (Node, JDK) to a supported LTS.
2. Package manager.
3. Build tool (Vite, bundler) and TypeScript.
4. Framework.
5. UI and data libraries.
6. Lint and test tools.
Commit after each green step.

## 7. Node Runtime
Node 26 has been LTS since October 2026 and Node 24 remains supported. From Node 27 there is one major per year and each becomes LTS.
Set the same version in `.nvmrc`, `engines`, CI and hosting settings. Watch native modules (they need rebuilds) and removed APIs.
In Acode the version comes from `apk`; check `apk policy nodejs` before requiring a newer one.

## 8. CommonJS To ESM
```json
{ "type": "module" }
```
| Old | New |
|---|---|
| `const x = require('x')` | `import x from 'x'` |
| `module.exports = y` | `export default y` |
| `__dirname` | `import.meta.dirname` (Node 20.11+) |
| `require('./a')` | `import './a.js'` (extension required) |
Rename config that must stay CommonJS to `.cjs`.

## 9. JavaScript To TypeScript
1. Add `tsconfig.json` with `allowJs: true`, `strict: false`.
2. Rename leaf modules first; type the boundaries with schemas.
3. Turn on strict options one at a time.
4. Do not hide errors with broad `any`.

## 10. Database And API Changes: Expand, Migrate, Contract
Rename `name` to `full_name` with no downtime:
```sql
-- 1 expand
alter table users add column full_name text;
-- 2 deploy code that writes both columns and reads full_name with fallback to name
-- 3 backfill in batches until 0 rows change
update users set full_name = name
where id in (select id from users where full_name is null and name is not null limit 1000);
-- 4 deploy code that uses only full_name
-- 5 contract, later and after a backup
alter table users drop column name;
```
Old mobile apps stay installed: keep old API fields or version the route until they are gone.
Local client data (IndexedDB, Room, SQLite) needs versioned migrations that keep user data:
```ts
const req = indexedDB.open('app', 3)
req.onupgradeneeded = e => {
  const db = req.result
  if (e.oldVersion < 1) db.createObjectStore('notes', { keyPath: 'id' })
  if (e.oldVersion < 2) req.transaction!.objectStore('notes').createIndex('updatedAt', 'updatedAt')
  if (e.oldVersion < 3) db.createObjectStore('outbox', { keyPath: 'opId' })
}
```
Android Room: write `Migration(from, to)`; never ship destructive fallback for user data.

## 11. Switching Libraries
1. Wrap current use in your own module.
2. Implement the module with the new library.
3. Move callers gradually.
4. Uninstall the old one when `grep` finds no use.

## 12. Framework Swap
Treat as a new build with a feature parity list: routes, URLs, auth sessions, SEO tags, redirects, analytics, PWA scope and service worker, environment variables. Move route by route (strangler) where hosting allows.
A replaced service worker must still update old clients; do not just delete `sw.js`.

## 13. When It Breaks
- Read the FIRST error.
- Check installed version: `npm ls <pkg>`.
- Clear caches: remove `node_modules/.vite`, `.next` or `.svelte-kit`, rebuild.
- Bisect by reverting the last step.

## 14. Verification Checklist
- [ ] Build, types, lint and tests pass with no new warnings ignored.
- [ ] Every key flow checked on phone and desktop by the user.
- [ ] Data intact; old clients still work.
- [ ] Deprecations reviewed.
- [ ] Rollback tested or clearly written, including data.
- [ ] README and `.env.example` updated.

## Gotchas
- **Skipping several majors:** errors stack up → step through.
- **Plugin lags behind:** framework upgraded, plugin not → check peer ranges first.
- **Green build, broken runtime:** defaults changed → run the flows.
- **Code rollback without data rollback:** old code cannot read new data → use expand and contract.
- **Cached old assets:** users see mixed versions → versioned filenames and a service worker update path.
- **Test tool upgrades:** config defaults shift (for example Vitest 5 inline projects inherit the root config) → compare test counts before and after.
