# DEPENDENCY MANAGEMENT SKILLS
Checked: 2026-12-26. Package manager defaults changed in 2026 (npm 12); check `npm -v` first.

## Purpose
Add, update, audit and remove packages without breaking builds or inviting supply chain attacks. A verified result: committed lockfile, clean install from it, passing build.

## Scope & Triggers
- **Use when:** install, update, outdated, audit, vulnerability, lockfile conflict, unused or heavy package.
- **Do NOT use when:** framework major upgrades (MIGRATION UPGRADE), install errors caused by Alpine itself (ALPINE LINUX TROUBLESHOOTING).

## 1. Non-Negotiable Guardrails
- One package manager per project. Keep its lockfile and commit it.
- CI and deploys use the frozen install (`npm ci`).
- Never delete the lockfile to "fix" things; that changes many versions at once.
- Never run `npm audit fix --force` without showing what majors it will install.
- Verify the exact package name before installing (typosquats, invented names).
- Do not approve install scripts blindly.
- Never commit registry tokens in `.npmrc`.
- Claude proposes new packages with a reason and waits for approval.

## 2. Should We Add It?
1. Can the platform do it? (`fetch`, `Intl`, `crypto.randomUUID`, `structuredClone`, CSS).
2. Check: `npm view <name> time.modified version license repository.url dependencies`
3. Maintained, expected owner, acceptable license (LEGAL & COMPLIANCE), size, types, works on musl/Alpine.
4. Runtime use → `dependencies`; build or test only → `devDependencies`.

## 3. Commands
| Task | npm | pnpm |
|---|---|---|
| clean install | `npm ci` | `pnpm install --frozen-lockfile` |
| add | `npm i pkg` | `pnpm add pkg` |
| add dev | `npm i -D pkg` | `pnpm add -D pkg` |
| remove | `npm uninstall pkg` | `pnpm remove pkg` |
| outdated | `npm outdated` | `pnpm outdated` |
| why installed | `npm explain pkg` | `pnpm why pkg` |
| audit | `npm audit` | `pnpm audit` |
Pin the manager and runtime:
```json
{ "packageManager": "npm@<version from npm -v>", "engines": { "node": ">=24" } }
```

## 4. Versions
- `1.4.2` = major.minor.patch.
- `^1.4.2` allows minor and patch; `~1.4.2` allows patch; exact allows none.
- Below 1.0 a minor can break.
- The lockfile, not the range, decides what gets installed by `npm ci`.

## 5. Supply Chain Protection
Release cooldown (project `.npmrc`, npm 11.10 or newer, value in days):
```
min-release-age=7
```
pnpm, in `pnpm-workspace.yaml` (value in minutes):
```yaml
minimumReleaseAge: 10080
```
Urgent security fix younger than the cooldown: override once on the command line after reading the advisory.

Install scripts: npm 12 does not run dependency install scripts unless allowed.
```sh
npm approve-scripts --allow-scripts-pending   # list what is waiting
npm approve-scripts esbuild                   # allow one you trust
npm deny-scripts some-package                 # block
```
The allow list is saved in `package.json`; commit it. A native package that "installed but does not work" often needs approval.
pnpm: `pnpm approve-builds`.
Also: `npm audit signatures` checks registry signatures and provenance. Use 2FA; publish with trusted publishing (OIDC) instead of long-lived tokens.

## 6. Safe Update Workflow
1. Clean tree, new branch, baseline build passes.
2. `npm outdated` and `npm audit`.
3. Group: security, patch and minor, each major alone.
4. Patch and minor:
```sh
git switch -c chore/deps-update
cp package.json package-lock.json /tmp/
npm update
npm ci && npm run build && npm test
git diff --stat
```
5. Major: read the changelog, one package per commit: `npm i pkg@<major>`.
6. Smoke test key screens, then merge.
Undo: `cp /tmp/package.json /tmp/package-lock.json . && npm ci`

## 7. Triaging Audit Results
For each advisory answer:
- Is it in shipped code or only a dev tool?
- Is the vulnerable function reachable with attacker input?
- Is a fixed version available?
| Case | Action |
|---|---|
| reachable, fix exists | update now |
| transitive, parent not updated | `overrides`, then test |
| not reachable | record reason and review date |
| no fix | mitigate, replace or remove |
| malicious package | remove, rotate every secret on that machine and CI, check for new files and workflows |

```json
{ "overrides": { "vulnerable-pkg": "2.3.4" } }
```
pnpm and Yarn use their own fields (`overrides` / `resolutions`). Remove the override when the parent catches up.

## 8. Lockfile Conflicts
Resolve `package.json` first, then regenerate only the lockfile:
```sh
git checkout --theirs package-lock.json
npm install --package-lock-only
npm ci && npm run build
```
During a rebase `--theirs` means your commit being replayed; check the result with `git diff`.

## 9. Removing Packages
```sh
npx knip
grep -rnE "from ['\"]PKG|require\(['\"]PKG|import\(['\"]PKG" src
grep -rn "PKG" *.config.* package.json .github 2>/dev/null
```
Replace `PKG` with the real name. Config files, CLI scripts and plugins use packages without imports. Uninstall, clean install, build, test, and remove its types and config.

## 10. Peer And Resolution Errors
- `ERESOLVE`: read which peer range conflicts. Update the lagging package or hold back the other.
- `--legacy-peer-deps` only hides it; use with a written reason.
- Two copies of React or similar: `npm explain react`, then dedupe or override.

## 11. Python
```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pip list --outdated
.venv/bin/pip install pip-audit && .venv/bin/pip-audit
```
Pin exact versions, or use a lock tool (`uv lock`, `pip-compile`) when the project already has one.
Android/Gradle: keep versions in `gradle/libs.versions.toml`; use dependency locking or verification for releases.

## 12. Automation
`.github/dependabot.yml`
```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule: { interval: weekly }
    cooldown: { default-days: 7 }
    groups:
      minor-and-patch:
        update-types: [minor, patch]
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: monthly }
```
No auto-merge without tests. Pin third-party GitHub Actions to a full commit SHA; give workflows minimum `permissions`.

## 13. Verification Checklist
- [ ] Only intended packages changed in `package.json` and lockfile.
- [ ] `npm ci` works from clean; build and tests pass.
- [ ] New install scripts reviewed.
- [ ] Remaining advisories listed with reasons.
- [ ] Rollback command given.

## Gotchas
- **`npm update` skips majors:** `outdated` still lists them → upgrade them one by one.
- **Mixed lockfiles:** different versions on each machine → delete the one for the unused manager, once, with approval.
- **Works locally, fails in CI:** lockfile not committed or Node differs → pin both.
- **Lockfile made on another OS:** missing optional native binary → reinstall and check ALPINE notes.
- **Green audit means safe:** audits only know published advisories.
