# STATE MANAGEMENT SKILLS
Checked: 2026-12-26.

## Purpose
Put every piece of state in the one right place: local, server, URL, form, persisted or global. A verified result has a single source of truth, survives refresh where users expect it and never shows contradicting values.

## Scope & Triggers
- **Use when:** designing data flow, prop drilling, stale or duplicated data, choosing a library, caching and optimistic updates.
- **Do NOT use when:** component composition (REACT PATTERNS), offline sync queues (OFFLINE-FIRST DATA), live transport (REALTIME FEATURES).

## 1. Non-Negotiable Guardrails
- One source of truth per fact.
- Never copy server data into a global client store.
- Never store what can be derived.
- Never keep secrets or long-lived tokens in global stores or `localStorage` when an httpOnly cookie is possible.
- Client state is never authorization. The server checks again.

## 2. Decision Order
Ask in this order and stop at the first yes:
1. Can it be computed from existing data? → derive it.
2. Does it come from a server? → server cache.
3. Should a shared link or refresh restore it? → URL.
4. Is it being typed into a form? → form state.
5. Is it used by one component or its close children? → local state.
6. Must it survive restart and is it device-only? → persisted storage.
7. Is it needed by distant parts of the app? → context or global store.

| Example | Home |
|---|---|
| product list | server cache |
| search text, filter, page, tab | URL |
| dropdown open | local |
| checkout fields | form |
| theme | persisted + context |
| cart for guests | persisted store; server cart once signed in |
| toast queue | global store |
| filtered count | derived |

## 3. Local State
```js
const [open, setOpen] = useState(false);
```
- Model exclusive situations as one value, not several booleans:
```js
const [status, setStatus] = useState("idle"); // idle | saving | saved | failed
```
- Store ids, not copies of selected objects: `selectedId`, then `items.find((i) => i.id === selectedId)`.

## 4. URL State
```js
const [params, setParams] = useSearchParams();
const q = params.get("q") ?? "";
const page = Math.max(1, Number(params.get("page")) || 1);

function update(changes) {
  setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value == null) next.delete(key);
      else next.set(key, String(value));
    }
    return next;
  }, { replace: true });
}
```
- Validate every value read from the URL; users can type anything.
- `replace` for keystrokes, push for real navigation steps.
- Changing a filter resets the page number.

## 5. Server State With TanStack Query
```js
export const orderKeys = {
  all: ["orders"],
  list: (filters) => ["orders", "list", filters],
  detail: (id) => ["orders", "detail", id],
};

export function useOrders(filters) {
  return useQuery({
    queryKey: orderKeys.list(filters),
    queryFn: ({ signal }) => api.listOrders(filters, { signal }),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useMarkPaid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.markPaid,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: orderKeys.all });
      const snapshot = qc.getQueriesData({ queryKey: ["orders", "list"] });
      qc.setQueriesData({ queryKey: ["orders", "list"] }, (rows) =>
        rows?.map((r) => (r.id === id ? { ...r, status: "paid" } : r)));
      return { snapshot };
    },
    onError: (_e, _id, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => qc.invalidateQueries({ queryKey: orderKeys.all }),
  });
}
```
- `staleTime` = how long data is fresh. `gcTime` = how long unused data stays cached.
- `isPending` means no data yet; `isFetching` means a request is running. Keep old data on screen during refetch.
- Optimistic updates only for reversible, low-risk actions. Never for payments.
- On sign out call `qc.clear()` so the next user sees nothing.

## 6. Form State
- Small forms: controlled state or React 19 actions.
- Larger forms: React Hook Form with a Zod resolver.
- Initialize edit forms after data arrives, keyed by record id; do not overwrite typing on background refetch.

## 7. Global Client State
### Context: low-frequency values
Theme, locale, signed-in user summary. Split providers so unrelated updates do not rerender everything.

### Zustand: frequently changing shared UI state
```js
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export const useCart = create(
  persist(
    (set) => ({
      lines: {},
      add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } })),
      remove: (id) => set((s) => {
        const next = { ...s.lines };
        delete next[id];
        return { lines: next };
      }),
      clear: () => set({ lines: {} }),
    }),
    { name: "cart", version: 1, storage: createJSONStorage(() => localStorage),
      migrate: (state) => state }
  )
);

const count = useCart((s) => Object.values(s.lines).reduce((a, b) => a + b, 0));
```
- Select narrow slices. Selecting new objects or arrays needs `useShallow`.
- Persist ids and quantities only; prices come from the server.

### Other choices
- Redux Toolkit: large teams needing strict action logs.
- Jotai or signals: many small independent atoms.
- State machines (XState or a reducer table): multi-step flows with illegal transitions.

## 8. Persisted State
- Version the stored shape and migrate it.
- Wrap access in `try/catch`; private mode and quotas can throw.
- Validate on read with a schema.
- IndexedDB for large or queryable data.

## 9. Sync Across Tabs
```js
const channel = new BroadcastChannel("app");
channel.postMessage({ type: "signed-out" });
channel.onmessage = (e) => { if (e.data.type === "signed-out") location.assign("/login"); };
```

## 10. Same Ideas Outside React
- Vue: `ref` locally, Pinia globally, TanStack Vue Query for server data.
- Svelte: `$state` locally, shared `.svelte.js` modules or context; never module globals for per-user data during server rendering.
- Next.js: server components fetch; the URL holds view state; client stores only for interaction.

## 11. Verification Checklist
- [ ] Each fact has one owner; no mirrored copies.
- [ ] Refresh and shared links restore filters.
- [ ] Sign out clears cache, stores and storage.
- [ ] Optimistic changes roll back on failure (test with the network off).
- [ ] Two tabs do not corrupt each other.

## Gotchas
- **Mirrored props:** `useState(props.value)` never updates → derive, or reset with `key`.
- **Cache key missing a filter:** wrong data shown → every input of the query goes in the key.
- **Old user's data after login switch:** cache not cleared.
- **Hydration mismatch from storage:** read persisted values after mount on server-rendered apps.
- **Global store as a dumping ground:** move server data out, then delete what is left unused.
