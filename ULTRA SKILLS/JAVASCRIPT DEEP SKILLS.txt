# JAVASCRIPT DEEP SKILLS
Checked: 2026-12-26. Verify support for newer APIs before relying on them.

## Purpose
Write JavaScript that is correct under concurrency, failure and scale: predictable async, deliberate closures, clean modules and none of the classic traps. A verified result runs without unhandled rejections, leaks or race conditions.

## Scope & Triggers
- **Use when:** any JS or TS logic, async bugs, "value is undefined", stale data, memory leaks, module or import errors, data transformation.
- **Do NOT use when:** React rendering rules (REACT PATTERNS), server structure (NODE BACKEND), bundler setup (VITE).

## 1. Non-Negotiable Guardrails
- `const` by default, `let` only when reassigned, never `var`.
- `===` and `!==` only. The one accepted exception is `x == null` (null or undefined).
- Every promise is awaited, returned, or explicitly handled. No floating promises.
- Never `eval`, `new Function`, or string arguments to `setTimeout`.
- Never merge untrusted objects without blocking `__proto__`, `constructor`, `prototype`.
- Never assign untrusted strings to `innerHTML`; use `textContent` or a vetted sanitizer.
- Money is integer minor units. Never add floating-point pesos.

## 2. Standard Workflow
1. Name the input, output and failure cases before writing.
2. Decide what is sync, what is async, and what can run in parallel.
3. Decide how the operation is cancelled and timed out.
4. Write pure functions first; keep DOM, network and storage at the edges.
5. Test empty, one, many, malformed and slow inputs.

## 3. Async Mastery
### 3.1 Sequential versus parallel
```js
// Slow: each waits for the previous one
const user = await getUser(id);
const orders = await getOrders(id);

// Parallel: independent work starts together
const [user2, orders2] = await Promise.all([getUser(id), getOrders(id)]);
```
| Combinator | Resolves | Rejects | Use for |
|---|---|---|---|
| `Promise.all` | all fulfil | first failure | all results required |
| `Promise.allSettled` | always | never | partial success is fine |
| `Promise.any` | first success | all fail | fallback mirrors |
| `Promise.race` | first to settle | first to settle | timeouts, first signal |

### 3.2 Loops
- `array.forEach(async ...)` does not wait. Use `for...of` for sequence or `Promise.all(array.map(...))` for parallel.
- Unbounded `Promise.all` over thousands of items exhausts connections. Limit concurrency:
```js
export async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }
  const size = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: size }, run));
  return results;
}
```

### 3.3 Timeouts and cancellation
```js
export async function fetchJson(url, { signal, timeout = 10000, ...init } = {}) {
  const signals = [AbortSignal.timeout(timeout)];
  if (signal) signals.push(signal);
  const res = await fetch(url, { ...init, signal: AbortSignal.any(signals) });
  if (!res.ok) throw new HttpError(res.status, url);
  if (res.status === 204) return null;
  return res.json();
}

export class HttpError extends Error {
  constructor(status, url) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
    this.status = status;
  }
}
```
- `fetch` does not reject on 4xx or 5xx. Always check `res.ok`.
- Ignore `AbortError` in UI code; it is an expected outcome. Report `TimeoutError`.

### 3.4 Latest request wins
```js
let controller;
async function search(term) {
  controller?.abort();
  controller = new AbortController();
  try {
    const data = await fetchJson(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
    render(data);
  } catch (err) {
    if (err.name !== "AbortError") showError(err);
  }
}
```

### 3.5 Retry with backoff and jitter
```js
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function retry(task, { tries = 3, base = 300 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (err) {
      const retryable = err.status === 429 || err.status >= 500 || err.name === "TypeError";
      if (!retryable || attempt >= tries) throw err;
      await sleep(base * 2 ** (attempt - 1) + Math.random() * base);
    }
  }
}
```
Retry only idempotent operations, or send an idempotency key.

### 3.6 Event loop
- Order: current call stack, then all microtasks (promises, `queueMicrotask`), then one macrotask (timers, events), then rendering.
- A long loop blocks input and paint. Split work and yield, or move it to a Web Worker.
- `await` inside `try` is required to catch rejections; `return promise` without `await` skips the local `catch`.

## 4. Closures and Scope
- A closure keeps a live reference to variables, not a snapshot.
- Uses: private state, factories, memoization, debounce, once-only guards.
```js
export function debounce(fn, wait = 250) {
  let timer;
  function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  }
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

export function once(fn) {
  let done = false;
  let value;
  return (...args) => {
    if (!done) {
      value = fn(...args);
      done = true;
    }
    return value;
  };
}
```
- Debounce waits for silence (search box). Throttle limits frequency (scroll, resize).
- Leak sources: listeners never removed, intervals never cleared, growing module-level `Map` caches, detached DOM nodes held by closures.
- Remove many listeners at once: `el.addEventListener("click", on, { signal })` then `controller.abort()`.
- Cache by object identity with `WeakMap` so entries are collectable.

## 5. Modules
- Use ES modules (`"type": "module"` in package.json). Include file extensions in Node relative imports.
- Prefer named exports; they rename safely and tree-shake well.
- Imports are live bindings and read-only for the importer.
- Lazy load heavy code: `const { drawChart } = await import("./chart.js");`
- Break circular imports by moving shared values into a third module.
- No side effects at import time except deliberate bootstrapping files.
- Barrel files (`index.js` re-exports) can slow builds and drag in unused code; keep them small.
- CommonJS from ESM: default import works for most packages; named imports may fail.

## 6. Common Traps
| Trap | Wrong | Right |
|---|---|---|
| Default sort is text | `[10,2,1].sort()` | `.sort((a,b) => a - b)` |
| Mutating shared arrays | `list.sort()` | `list.toSorted()`, `toSpliced`, `with` |
| Falsy defaults | `qty \|\| 1` turns 0 into 1 | `qty ?? 1` |
| Shallow copy | `{ ...state }` shares nested | `structuredClone(state)` |
| Parsing numbers | `parseInt("08px")` silently | `Number(x)` plus `Number.isFinite` |
| NaN check | `x === NaN` | `Number.isNaN(x)` |
| typeof null | `typeof x === "object"` | `x !== null && typeof x === "object"` |
| Date strings | `new Date("2026-01-05")` is UTC | pass parts, or format with an explicit `timeZone` |
| Lost `this` | `btn.onclick = obj.save` | `() => obj.save()` |
| JSON | `JSON.parse(raw)` unguarded | `try/catch`, then validate shape |
| Object keys | plain object as dictionary | `Map` or `Object.create(null)` |

## 7. Modern Toolbox
- Arrays: `at(-1)`, `findLast`, `flatMap`, `toSorted`, `toReversed`, `Object.groupBy`, `Map.groupBy`.
- Sets: `union`, `intersection`, `difference`, `isSubsetOf`.
- Iterator helpers: `map`, `filter`, `take` on iterators without building arrays.
- `Promise.withResolvers()`, `Promise.try()`, `Array.fromAsync()`.
- `Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" })`, `Intl.DateTimeFormat` with `timeZone: "Asia/Manila"`, `Intl.RelativeTimeFormat`.
- `crypto.randomUUID()` for ids (secure contexts).
- Web APIs: `IntersectionObserver`, `ResizeObserver`, `BroadcastChannel`, Web Workers, `requestIdleCallback` (with fallback).
- `Temporal` replaces `Date` where supported; check the target browsers and add a polyfill if needed.

## 8. Error Design
- Throw `Error` objects, never strings. Chain causes: `new Error("Save failed", { cause: err })`.
- Separate expected failures (validation: return `{ ok: false, error }`) from bugs (throw).
- Catch at boundaries where something useful can happen. Never leave an empty `catch`.
- Register `window.addEventListener("unhandledrejection", ...)` for reporting, not as a substitute for handling.

## 9. Verification Checklist
- [ ] `node --check file.js` passes (or `npx tsc --noEmit`).
- [ ] No floating promises; every request has a timeout or cancel path.
- [ ] Listeners, timers and observers are cleaned up.
- [ ] Empty, error and slow-network cases were exercised.
- [ ] No mutation of inputs or shared state by accident.

## Gotchas
- **Stale closure:** a callback created earlier reads old values → create it where values are current or read from a mutable ref.
- **Swallowed rejection:** `catch {}` hides the cause → log with context and surface to the user.
- **Double submit:** async handler fires twice → guard with a pending flag and disable the control.
- **Race on fast typing:** older response overwrites newer → abort or compare request ids.
- **Accidental serial awaits:** page feels slow → group independent work with `Promise.all`.
