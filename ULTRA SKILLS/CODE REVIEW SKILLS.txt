# CODE REVIEW SKILLS
Checked: 2026-12-26.

## Purpose
Review a change before commit and find real defects first. A verified result is a short list of findings with location, impact and fix, plus a clear verdict.

## Scope & Triggers
- **Use when:** "review", "check my changes", before commit, push, merge or release, or after Claude generates a larger change.
- **Do NOT use when:** reviewing a whole old codebase for debt (TECHNICAL DEBT), fixing a known error (DEBUGGING).

## 1. Non-Negotiable Guardrails
- Review only code that was actually seen. Say what was not.
- Never claim a build or test passed without its output.
- Findings need evidence: the line, the input that breaks it, the result.
- Do not invent problems to look thorough. "No blocking issues" is a valid result.
- Do not rewrite unrelated code during a review.
- A found secret means rotate it, not only delete it.
- Comments are about the code, never the person.

## 2. Standard Workflow
1. Ask for the change with one read-only paste.
2. State the intent of the change in one line. If unknown, ask.
3. Pass 1: scope. Pass 2: correctness. Pass 3: security and data. Pass 4: tests and UX. Pass 5: maintainability.
4. Report findings by severity.
5. After fixes, review only the new diff.

## 3. Collecting The Change
```sh
git status --short
git diff --stat HEAD
git diff HEAD -- . ':(exclude)package-lock.json' ':(exclude)pnpm-lock.yaml'
git ls-files --others --exclude-standard
```
Untracked files do not appear in `git diff`; print the relevant ones too.
Large diff: review file by file, risky files first (auth, money, migrations, config).

Pre-commit scan of added lines:
```sh
git diff --cached -U0 | grep -nE '^\+.*(api[_-]?key|secret|password|service_role|PRIVATE KEY|sk_live_)' || echo "no obvious secrets"
git diff --cached -U0 | grep -nE '^\+.*(console\.log|debugger|\.only\(|<<<<<<<|>>>>>>>)' || echo "no debug leftovers"
git diff --cached --check
```
These are simple patterns; they do not prove there are no secrets.

## 4. Severity
| Level | Meaning | Action |
|---|---|---|
| P0 Blocker | data loss, security hole, broken build, money error | do not commit |
| P1 Major | wrong behavior in a likely case | fix before merge |
| P2 Minor | edge case, clarity, small risk | fix soon |
| Nit | style preference | optional; keep few |

## 5. Scope Pass
- Does the diff do what was asked, and only that?
- Unrelated reformatting, deleted features, new dependencies, generated files?
- Config, env and migration changes included where code needs them?

## 6. Correctness Pass
- Empty, null, zero, negative, huge, duplicate, Unicode input.
- Off-by-one and range boundaries; pagination ends.
- Async: missing `await`, unhandled rejection, race, double submit, stale response overwriting new.
- Errors: swallowed, wrong status, leaked internals, no retry path.
- State: stale closure, wrong effect dependencies, missing cleanup of listeners, timers, subscriptions.
- Money in integer minor units; time zones explicit.
- Transactions around multi-step writes; idempotency on retries and webhooks.

## 7. Security And Data Pass
- Input validated on the server.
- Authentication AND ownership checked on new endpoints.
- Parameterized queries; no `dangerouslySetInnerHTML`, `eval` or shell string building with user data.
- Secrets absent from client bundles (check public env prefixes such as `VITE_`, `NEXT_PUBLIC_`).
- Logs free of passwords, tokens and personal data.
- Migrations reversible or additive; no drop without backup.
- CORS, redirects, uploads and rate limits considered.

## 8. Performance Pass
- Query inside a loop (N+1); missing index for a new filter; unbounded list.
- Large import added to the client bundle.
- Heavy work on every render or keystroke.

## 9. Tests, UX, Accessibility
- Is there a test that would fail without this change?
- Loading, empty, error and success states present.
- Keyboard access, labels, focus and 320px layout.
- Text clear and no fake data.

## 10. Maintainability
- Names say what things are. One function, one job.
- Duplication of an existing helper.
- Dead code, commented blocks, TODO without context.
- Public behavior change documented (README, changelog, `.env.example`).

## 11. Report Format
```
VERDICT: Fix before commit (1 P0, 1 P1)

P0  api/orders.ts:42 - any signed-in user can delete any order
    Why: query filters by id only.
    Fix: add `and user_id = $2`; return 404 when no row.

P1  CartButton.tsx:18 - double tap adds two items
    Fix: disable while the request is pending; send an idempotency key.

Checked: diff of 4 files. Not checked: database policies, running build.
```
Then give ONE paste with the fixes (per CORE SKILLS), followed by the verify command.

## 12. Common Findings With Fixes
Race on stale search results:
```ts
useEffect(() => {
  const ac = new AbortController()
  fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ac.signal })
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
    .then(setResults)
    .catch(e => { if (e.name !== 'AbortError') setError('Search failed') })
  return () => ac.abort()
}, [q])
```
`forEach` with async (does not wait):
```ts
for (const item of items) await save(item)           // sequential
await Promise.all(items.map(item => save(item)))     // parallel, bounded lists only
```
Falsy default that eats zero:
```ts
const qty = input.qty ?? 1    // not: input.qty || 1
```

## 13. Self-Review Before Claude Sends Code
- Re-read the patch for syntax, imports and names that exist in the shown files.
- Anchors match exactly once; no placeholders.
- Consider empty, error and unauthorized paths.
- State what was not verified.

## 14. Verification Checklist
- [ ] Intent matched, no surprise changes.
- [ ] No P0 or P1 open.
- [ ] Build, type check and tests run by the user with output.
- [ ] `git status` clean of `.env`, backups and artifacts.
- [ ] Commit message says what and why, e.g. `fix(orders): check owner on delete`.

## Gotchas
- **Reviewing only added lines:** a removed guard is the bug → read removals too.
- **Nit flood:** real defect buried → blockers first, few nits.
- **Lockfile ignored:** unexpected package appears → compare with `package.json` changes.
- **Assuming the helper is safe:** ask to see it when the change relies on it.
- **Huge mixed commit:** cannot review → split refactor from behavior change.
