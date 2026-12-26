# ADMIN DASHBOARD SKILLS
Checked: 2026-12-26.

## Purpose
Build back-office screens that handle large tables, filters, bulk actions and audit trails without accidents. A verified result enforces permissions on the server and records who changed what.

## Scope & Triggers
- **Use when:** admin panels, moderation queues, management tables, internal tools.
- **Do NOT use when:** chart design (dataviz and design files), customer-facing store pages.

## 1. Non-Negotiable Guardrails
- Every admin endpoint checks authentication and role on the server. Hiding a button is not security.
- Roles come from a server-controlled table, never editable user metadata.
- Destructive actions confirm the exact target and count.
- Prefer soft delete with restore.
- Audit log is append-only.
- No fake statistics.

## 2. Screen Structure
Sidebar (drawer on phones) → page header with one primary action → filters → table or cards → pagination. Detail opens in a page or side panel with its own URL.

## 3. Roles
| Action | viewer | staff | admin |
|---|---|---|---|
| read | yes | yes | yes |
| edit | no | yes | yes |
| delete, roles, export | no | no | yes |
Define the matrix before coding and test it.

## 4. Server-Side Lists
```js
const SORTABLE = { created: "created_at", total: "total_centavos", number: "number" };

export function buildList(params) {
  const size = Math.min(Math.max(Number(params.get("size")) || 25, 1), 100);
  const page = Math.max(Number(params.get("page")) || 1, 1);
  const column = Object.hasOwn(SORTABLE, params.get("sort") ?? "") ? SORTABLE[params.get("sort")] : "created_at";
  const dir = params.get("dir") === "asc" ? "asc" : "desc";
  const where = ["deleted_at is null"];
  const values = [];
  if (params.get("status")) { values.push(params.get("status")); where.push(`status = $${values.length}`); }
  if (params.get("q")) { values.push(`%${params.get("q").slice(0, 80)}%`); where.push(`number ilike $${values.length}`); }
  values.push(size, (page - 1) * size);
  return {
    sql: `select id, number, status, total_centavos, created_at, count(*) over() as total_count
          from orders where ${where.join(" and ")}
          order by ${column} ${dir}, id
          limit $${values.length - 1} offset $${values.length}`,
    values,
  };
}
```
- Sort columns come from an allowlist; values are parameters.
- Use keyset pagination for very large tables.

## 5. Table Behavior
- Filters, sort and page in the URL.
- Search debounced about 300ms.
- Sticky header; sortable headers are buttons with `aria-sort`.
- Skeleton rows while loading; separate "no data" and "no matches" states.
- On narrow screens show cards or keep the key column sticky in a scroll region.
- Numbers right aligned, tabular figures.

## 6. Bulk Actions
- Selection is a set of ids; make clear whether "all" means this page or all matches.
- Show count and action name before running.
- Server validates each id and permission, caps batch size, runs in a transaction or returns per-item results.
```json
{ "ok": true, "data": { "succeeded": ["a1", "a2"], "failed": [{ "id": "a3", "reason": "already shipped" }] } }
```
- Keep failed rows selected for retry. Large jobs run in the background with progress.

## 7. Editing
- Forms show current values; warn on unsaved changes.
- Optimistic concurrency:
```sql
update products set name = $1, version = version + 1
where id = $2 and version = $3
returning version;
```
No row means someone else changed it: reload and compare.

## 8. Audit Trail
```sql
create table audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  action text not null,
  entity text not null,
  entity_id text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
revoke update, delete on audit_log from public;
```
Also revoke from application roles. Write the entry in the same transaction as the change. Never log passwords or tokens.

## 9. Dashboard Home
A few real measures with period and comparison, items needing action first, then recent activity. Each number links to the filtered list.

## 10. Exports and Imports
- Exports respect filters and permissions and are audited.
- Escape CSV cells that start with `=`, `+`, `-`, `@` to stop formula injection.
- Imports preview, validate every row and report errors before writing.

## 11. Verification Checklist
- [ ] Non-admin calling the API directly is refused.
- [ ] Bulk delete shows the right count and can be restored.
- [ ] Refresh keeps filters.
- [ ] Every change appears in the audit log.
- [ ] Usable with keyboard and at 360px.

## Gotchas
- **Loads all rows:** slow and leaky → paginate on the server.
- **Offset drift during edits:** stable secondary sort.
- **Admin check only in the router:** API open to anyone.
- **"Select all" deletes more than seen:** state the scope explicitly.
