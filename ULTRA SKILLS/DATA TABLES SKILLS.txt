# DATA TABLES SKILLS
Checked: 2026-12-26. TanStack Table v9 is stable since August 2026; match the version already in package.json.

## Purpose
Show many records so people can find, compare and act on them, on a desktop and on a phone. A verified result sorts and pages correctly across the whole data set and shows loading, empty and error states.

## Scope & Triggers
- **Use when:** admin lists, orders, inventory, reports, any sortable or filterable rows.
- **Do NOT use when:** a few items that read better as cards, or a spreadsheet the user edits freely (CSV AND EXCEL).

## 1. Non-Negotiable Guardrails
- Over a few hundred rows: sort, filter and page on the server.
- Never sort or filter only the current page and present it as the whole result.
- Allowlist sort columns; never build SQL from a column name the client sent.
- Stable order: always add a unique tiebreaker (id).
- Use a real `<table>` with `<th scope="col">` for tabular data.
- Bulk destructive actions need a custom confirm dialog stating the count.

## 2. Choose The Mode
| Rows | Approach |
|---|---|
| under ~500 | client sort and filter |
| thousands+ | server side, keyset or offset paging |
| long continuous scroll | virtualization (TanStack Virtual) |

## 3. Markup
```html
<div class="table-wrap" role="region" aria-label="Orders" tabindex="0">
  <table>
    <caption class="sr-only">Orders, newest first</caption>
    <thead>
      <tr>
        <th scope="col">Customer</th>
        <th scope="col" aria-sort="descending"><button type="button">Total</button></th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Ana Cruz</td><td class="num">&#8369;1,250.00</td></tr>
    </tbody>
  </table>
</div>
```
```css
.table-wrap { overflow: auto; max-height: 70vh; }
table { width: 100%; border-collapse: separate; border-spacing: 0; }
th, td { padding: .625rem .75rem; text-align: left; border-bottom: 1px solid var(--border); }
th { position: sticky; top: 0; background: var(--surface); }
.num { text-align: right; font-variant-numeric: tabular-nums; }
th button { min-height: 44px; }
```

## 4. Sort State In The URL
```js
const SORTABLE = new Set(["created_at", "total", "customer"]);

export function readTableState(search) {
  const p = new URLSearchParams(search);
  const sort = SORTABLE.has(p.get("sort")) ? p.get("sort") : "created_at";
  const dir = p.get("dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(p.get("page"), 10) || 1);
  const size = [10, 25, 50, 100].includes(Number(p.get("size"))) ? Number(p.get("size")) : 25;
  return { sort, dir, page, size, q: (p.get("q") ?? "").trim().slice(0, 100) };
}

export function pageInfo(total, page, size) {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);
  const from = total === 0 ? 0 : (current - 1) * size + 1;
  return { pages, current, from, to: Math.min(current * size, total) };
}
```
Changing filter, sort or size resets page to 1. Show "26-50 of 312".

## 5. Server Paging
Offset (simple, page numbers):
```sql
select id, customer, total, created_at
from orders
where ($1 = '' or customer ilike '%' || $1 || '%')
order by created_at desc, id desc
limit $2 offset $3;
```
Keyset (fast on big tables, next and previous only):
```sql
select id, customer, total, created_at
from orders
where (created_at, id) < ($1::timestamptz, $2::bigint)
order by created_at desc, id desc
limit 25;
```
```sql
create index if not exists orders_created_id on orders (created_at desc, id desc);
```
Supabase: `.order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + size - 1)` with `{ count: "exact" }` (or `"estimated"` for very large tables). RLS still applies.

## 6. TanStack Table v9 (React)
```tsx
import { useTable, tableFeatures, rowSortingFeature, createSortedRowModel, sortFns } from "@tanstack/react-table";

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns });

const table = useTable({ features, columns, data });
```
Define `features` outside the component. v8 examples (`useReactTable`, `getSortedRowModel`) do not match v9. For server mode, keep sort and page in your own state and pass ready rows.

## 7. Filtering
- Search box: debounce about 300 ms, cancel the older request with AbortController.
- Filters as chips that can be removed, plus "Clear all".
- Use custom dropdowns, not native pickers, with keyboard support.
- Phone: filters open in a bottom sheet with "Show 12 results".

## 8. Mobile Layouts
| Layout | Use when |
|---|---|
| horizontal scroll, sticky first column | comparing numbers across columns |
| stacked cards | each row is read alone |
| priority columns + expand row | many columns, a few matter |
Cards are a list (`<ul>`), with labels visible. Keep sorting available as a "Sort" control.
```css
@media (max-width: 40rem) {
  td:first-child, th:first-child { position: sticky; left: 0; background: var(--surface); }
}
```

## 9. Selection and Bulk Actions
- Header checkbox selects the page; offer "Select all 312" as a separate explicit step.
- Show a bar with count and actions.
- Clear selection when the filter changes.
- Re-check permission per row on the server; report partial failures.

## 10. States
| State | Show |
|---|---|
| first load | skeleton rows |
| reload | keep old rows, small progress mark |
| no data yet | what it is and an Add button |
| no match | "No orders match" and Clear filters |
| error | message and Retry |

## 11. Export
Export the filtered result (not just the page), say which, and neutralize formulas (CSV AND EXCEL).

## 12. Verification Checklist
- [ ] Sort and page across more than one page of seeded data.
- [ ] No duplicate or missing rows between pages.
- [ ] 360 px width usable.
- [ ] Keyboard can sort and select.
- [ ] Unknown `sort=` value is ignored.

## Gotchas
- **Sticky header not sticking:** the scroll container needs a height.
- **Numbers sorting as text:** store and sort numeric types.
- **Old results overwrite new:** abort or compare request ids.
- **Exact counts are slow** on big tables.
