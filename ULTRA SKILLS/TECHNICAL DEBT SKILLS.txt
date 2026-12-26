# TECHNICAL DEBT SKILLS
Checked: 2026-12-26.

## Purpose
Find messy code, rank it by real cost, and pay it down in small safe steps. A verified result: a written register, one finished item at a time, behavior unchanged.

## Scope & Triggers
- **Use when:** "clean up", "messy", "hard to change", same bug returning, slow feature work, audit of an old project.
- **Do NOT use when:** the mechanics of splitting and renaming (SAFE REFACTORING does the moves; this file decides what and why), version upgrades (MIGRATION UPGRADE).

## 1. Non-Negotiable Guardrails
- No rewrite of a working app without the user's explicit approval.
- Refactoring changes structure, not behavior. Never mix it with features in one commit.
- Protect behavior with tests or a written manual check BEFORE changing code.
- One item per batch; build passes after each.
- Never delete code as "unused" without searching for dynamic use.
- Ugly but stable and rarely touched code may stay.

## 2. Standard Workflow
1. Inventory with the commands below.
2. Confirm pain with the user: what is slow or breaks?
3. Score and rank.
4. Write `TECH_DEBT.md`.
5. Get approval for the top item.
6. Add safety net, refactor in small steps, verify, commit.
7. Update the register; add a guard so it does not return.

## 3. Finding Debt
Biggest source files:
```sh
find src -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.py' \) -exec wc -l {} + | sort -rn | head -20
```
Most changed files (churn):
```sh
git log --since="6 months ago" --name-only --pretty=format: | grep -v '^$' | sort | uniq -c | sort -rn | head -20
```
Files that attract bug fixes:
```sh
git log -i --grep='fix' --name-only --pretty=format: | grep -v '^$' | sort | uniq -c | sort -rn | head -20
```
Markers and escapes:
```sh
grep -rnE 'TODO|FIXME|HACK|@ts-ignore|@ts-expect-error|eslint-disable|: any\b|except:' src | head -50
```
Unused files, exports and packages (JS/TS): `npx knip`
Duplication: `npx jscpd src`
Types and lint: `npx tsc --noEmit` and `npm run lint`
Treat tool output as leads to verify, not verdicts. In Acode, a tool with native parts may fail; skip it and use grep.

## 4. Debt Types
| Type | Signs | Typical payment |
|---|---|---|
| Duplication | same rule in 3 places | one function, one owner |
| Giant file or function | many reasons to change | extract by responsibility |
| Tangled dependencies | circular imports, UI calls DB | layers with one direction |
| Weak types | `any`, unchecked JSON | schema at the boundary |
| Hidden state | globals, order-dependent calls | pass values explicitly |
| Missing tests | fear of change | characterization tests |
| Dead code | unused flags and routes | delete after search |
| Old dependencies | unsupported versions | DEPENDENCY MANAGEMENT |
| Config sprawl | magic numbers, repeated URLs | one config module |
| Missing docs | setup only in someone's head | README steps |

## 5. Ranking
Score each 1 to 5:
- **Pain:** bugs or delay it causes.
- **Frequency:** how often the area changes.
- **Risk:** damage if it stays (security, money, data).
- **Effort:** size of the fix.
`priority = (pain + risk) * frequency / effort`
Override: security or data loss risk goes first regardless of score.

| Quadrant | Do |
|---|---|
| high value, low effort | now |
| high value, high effort | plan in slices |
| low value, low effort | when already in the file |
| low value, high effort | leave it |

## 6. Register Template
```markdown
# Technical Debt
| ID | Area | Problem | Impact | Pain | Freq | Risk | Effort | Score | Status |
|----|------|---------|--------|------|------|------|--------|-------|--------|
| D1 | checkout.ts | price rule copied 3x | wrong totals | 4 | 4 | 5 | 2 | 18 | next |
```
Each item also records: how we know it is fixed.

## 7. Safety Net: Characterization Tests
Capture what the code does NOW, even if odd:
```ts
import { it, expect } from 'vitest'
import { shippingFee } from './shipping'

it.each([
  [0, 'metro'], [999, 'metro'], [1000, 'metro'], [1000, 'province'], [-5, 'metro'],
] as const)('keeps current fee for %i in %s', (subtotal, zone) => {
  expect(shippingFee(subtotal, zone)).toMatchSnapshot()
})
```
Review the first snapshot; record surprising results as bugs to fix separately.
No test tool: write down inputs and expected screen results for the user to compare.

## 8. Payment Moves
Guard clauses instead of nesting:
```ts
export function canCheckout(u?: User, c?: Cart) {
  if (!u) return false
  if (!c || c.items.length === 0) return false
  return !u.blocked
}
```
Table instead of repeated branches:
```ts
const FEE = { metro: 5000, province: 12000, island: 20000 } as const
export const fee = (zone: keyof typeof FEE) => FEE[zone]
```
Validate at the boundary and drop `any`:
```ts
import { z } from 'zod'
const Product = z.object({ id: z.string(), priceCents: z.number().int().nonnegative() })
export type Product = z.infer<typeof Product>
export const parseProduct = (raw: unknown) => Product.parse(raw)
```
Separate decision from effect:
```ts
export const reorderList = (stock: Item[]) => stock.filter(i => i.qty <= i.minQty)
export async function notifyLowStock(repo: Repo, mail: Mailer) {
  const low = reorderList(await repo.all())
  if (low.length) await mail.send(low)
}
```

## 9. Large Replacements: Strangler Pattern
1. Put an interface in front of the old part.
2. Build the new part behind it.
3. Move callers or routes one at a time, behind a flag if risky.
4. Compare results; keep rollback.
5. Delete the old part only when nothing calls it.

## 10. Preventing New Debt
- Ratchet: record today's count of errors or `any` and fail CI if it rises.
- Turn on stricter rules per folder, not everywhere at once.
- Boy scout rule: improve the code you already touch, in a separate commit.
- Budget a share of each phase for debt.
- When taking a shortcut on purpose, record it in the register with a trigger to revisit.

## 11. Explaining To A Client Or Owner
State cost in plain terms: "Price changes take three edits and have caused two wrong totals. About half a day to fix."
Never promise speed gains that cannot be measured.

## 12. Verification Checklist
- [ ] Behavior proven unchanged (tests or user's manual check).
- [ ] Build, type and lint counts no worse.
- [ ] Diff contains structure changes only.
- [ ] Register updated with result.
- [ ] Undo path given.

## Gotchas
- **Rewrite temptation:** old code holds fixed edge cases → improve in slices.
- **Premature abstraction:** two similar things forced into one → wait for the third and same reason to change.
- **Cleaning stable code:** risk with no benefit → rank by churn.
- **Deleting "unused" code:** used by string name, route convention or cron → search names and configs.
- **Silent behavior change:** "fixing" odd behavior during refactor → separate commit and tell the user.
