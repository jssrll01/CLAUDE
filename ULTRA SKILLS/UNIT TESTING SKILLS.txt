# UNIT TESTING SKILLS
Checked: 2026-12-26. Vitest 5 is the current major. Run `npm ls vitest` and follow the installed version.

## Purpose
Write small, fast, deterministic tests for functions, modules and components. A verified result fails when the behavior breaks, passes when it works, and survives refactoring.

## Scope & Triggers
- **Use when:** `/test`, writing tests, a bug that needs a regression test, before refactoring, logic with money, dates, permissions or parsing.
- **Do NOT use when:** full browser flows (E2E TESTING), manual UI checks (BROWSER QA & TESTING).

## 1. Non-Negotiable Guardrails
- Test behavior through the public surface, not private internals.
- No real network, clock, randomness or shared database in unit tests.
- Never weaken an assertion, skip a test or edit expected values just to get green. Find out which side is wrong first.
- A new test must be seen to fail once (break the code or write it before the fix).
- Never say tests pass until the user runs them and pastes the output.
- No snapshot of a large tree as the only assertion.

## 2. Standard Workflow
1. Read the code under test. List inputs, outputs, side effects and errors.
2. Write the case list: normal, boundaries, empty, invalid, failure, permission.
3. Name each case as a sentence: `rejects a negative quantity`.
4. Arrange, Act, Assert. One behavior per test.
5. Run once; confirm the failure message is readable.
6. Fix or implement; run the file, then the whole suite.

## 3. Setup
```sh
npm i -D vitest
# React components:
npm i -D jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom msw
```
`vitest.config.ts`
```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
})
```
`src/test/setup.ts`
```ts
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
afterEach(() => cleanup())
```
Omit the setup lines for a project without React. Component files start with `// @vitest-environment jsdom`.
`package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`.
Vitest Browser Mode needs a real browser and does not run in Acode; use jsdom or happy-dom there.

## 4. Pure Functions
`src/cart.ts`
```ts
export type Line = { priceCents: number; qty: number }

export function total(lines: Line[], discountPct = 0): number {
  if (discountPct < 0 || discountPct > 100) throw new RangeError('discount out of range')
  const sum = lines.reduce((acc, l) => {
    if (!Number.isInteger(l.qty) || l.qty < 0) throw new RangeError('bad quantity')
    return acc + l.priceCents * l.qty
  }, 0)
  return Math.round(sum * (100 - discountPct) / 100)
}
```
`src/cart.test.ts`
```ts
import { describe, it, expect } from 'vitest'
import { total } from './cart'

describe('total', () => {
  it('is zero for an empty cart', () => {
    expect(total([])).toBe(0)
  })

  it.each([
    { pct: 0, expected: 2000 },
    { pct: 10, expected: 1800 },
    { pct: 100, expected: 0 },
  ])('applies $pct% discount', ({ pct, expected }) => {
    expect(total([{ priceCents: 1000, qty: 2 }], pct)).toBe(expected)
  })

  it.each([-1, 101])('rejects discount %i', pct => {
    expect(() => total([], pct)).toThrow(RangeError)
  })

  it('rejects a fractional quantity', () => {
    expect(() => total([{ priceCents: 1, qty: 1.5 }])).toThrow('bad quantity')
  })
})
```

## 5. Choosing Matchers
| Need | Matcher |
|---|---|
| primitive or same reference | `toBe` |
| deep equality, ignore `undefined` keys | `toEqual` |
| exact shape and types | `toStrictEqual` |
| part of an object | `toMatchObject` |
| floats | `toBeCloseTo` |
| thrown error | `expect(() => fn()).toThrow()` |
| rejected promise | `await expect(p).rejects.toThrow()` |
| call check | `toHaveBeenCalledWith`, `toHaveBeenCalledTimes` |

## 6. Design For Testability
Pass changing things in as arguments:
```ts
export function isExpired(expiresAt: Date, now: Date = new Date()) {
  return expiresAt.getTime() <= now.getTime()
}
```
Keep logic pure; keep I/O in a thin outer layer.

## 7. Test Doubles
| Double | Use |
|---|---|
| stub | return a fixed value |
| spy | record calls, keep or replace behavior |
| fake | small working version, such as an in-memory repository |
| mock of a module | last resort, at a system boundary |

```ts
import { it, expect, vi } from 'vitest'
import { sendReceipt } from './receipt'
import * as mailer from './mailer'

vi.mock('./mailer')

it('emails the receipt once', async () => {
  vi.mocked(mailer.send).mockResolvedValue(undefined)
  await sendReceipt({ email: 'a@example.com', totalCents: 500 })
  expect(mailer.send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ to: 'a@example.com' }))
})
```
`vi.mock` is hoisted above imports; variables it needs must come from `vi.hoisted`.

## 8. Time And Async
```ts
import { afterEach, it, expect, vi } from 'vitest'
import { debounce } from './debounce'

afterEach(() => vi.useRealTimers())

it('runs only the last call', async () => {
  vi.useFakeTimers()
  const fn = vi.fn()
  const run = debounce(fn, 200)
  run('a'); run('b')
  await vi.advanceTimersByTimeAsync(200)
  expect(fn).toHaveBeenCalledExactlyOnceWith('b')
})
```
- Fixed date: `vi.setSystemTime(new Date('2026-12-26T00:00:00Z'))`.
- Always `await` promises and async assertions.
- Never sleep with real `setTimeout` to "wait for it".

## 9. Component Tests (React Testing Library)
```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { beforeAll, afterAll, afterEach, it, expect } from 'vitest'
import { SubscribeForm } from './SubscribeForm'

const server = setupServer(
  http.post('*/api/subscribe', () => HttpResponse.json({ ok: true })))
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('confirms a subscription', async () => {
  const user = userEvent.setup()
  render(<SubscribeForm />)
  await user.type(screen.getByLabelText('Email'), 'a@example.com')
  await user.click(screen.getByRole('button', { name: 'Subscribe' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Subscribed')
})

it('shows the server error', async () => {
  server.use(http.post('*/api/subscribe', () => new HttpResponse(null, { status: 500 })))
  const user = userEvent.setup()
  render(<SubscribeForm />)
  await user.type(screen.getByLabelText('Email'), 'a@example.com')
  await user.click(screen.getByRole('button', { name: 'Subscribe' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Try again')
})
```
Query priority: `getByRole` → `getByLabelText` → `getByText` → `getByTestId` (last).
`getBy` must exist now, `queryBy` for absence, `findBy` waits.
jsdom lacks real layout and parts of `dialog`, observers and media queries; test those in a browser.
Component fetch calls with relative URLs need a jsdom URL (the default works) so MSW can match them.

## 10. API Handlers And Repositories
- Call the handler with a built `Request`; assert status and body.
- Use a fake repository for unit tests.
- SQL, constraints and RLS need an integration test against a real database; a mock proves nothing about them.
```ts
it('returns 404 for another user\'s order', async () => {
  const repo = { findOwned: vi.fn().mockResolvedValue(null) }
  const res = await getOrder({ userId: 'u2', orderId: 'o1' }, repo)
  expect(res.status).toBe(404)
  expect(repo.findOwned).toHaveBeenCalledWith('o1', 'u2')
})
```

## 11. Python
```sh
python3 -m venv .venv && .venv/bin/pip install pytest
```
```python
import pytest
from cart import total

@pytest.mark.parametrize("pct,expected", [(0, 2000), (10, 1800)])
def test_discount(pct, expected):
    assert total([(1000, 2)], pct) == expected

def test_rejects_bad_discount():
    with pytest.raises(ValueError):
        total([], 101)
```
Run `.venv/bin/python -m pytest -q`. Use `tmp_path` for files and `monkeypatch` for env values.

## 12. What To Test First
1. Money, permissions, auth, data deletion.
2. Parsing and validation of outside input.
3. Branch-heavy logic and past bugs.
4. Shared utilities.
Skip trivial getters, framework behavior and pure styling.

## 13. Speed And Coverage
- `npx vitest run path/to/file` while working; `--last-failed` or `--since-last-run` need Vitest 5.1 or newer.
- Coverage: `npm i -D @vitest/coverage-v8`, then `npx vitest run --coverage`. Use it to find untested branches, not as a score to game.

## 14. Verification Checklist
- [ ] Each test fails for the right reason when behavior breaks.
- [ ] Passes alone and with the whole suite, in any order.
- [ ] No network, real time or leftover global state.
- [ ] Error and boundary cases covered.
- [ ] User ran `npm test` and reported the result.

## Gotchas
- **Missing `await`:** test passes before the assertion runs → await every promise.
- **Over-mocking:** test checks the mock → use real collaborators where cheap.
- **Shared mutable fixtures:** order dependence → build fresh data with a factory.
- **`toEqual` hides `undefined` keys:** use `toStrictEqual` when shape matters.
- **Local time zone dates:** passes in Manila, fails in CI on UTC → pass explicit offsets.
- **Fake timers with userEvent:** hangs → `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`.
