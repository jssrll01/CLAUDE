# SQL QUERY OPTIMIZATION SKILLS

## Purpose
Find why a query is slow from evidence, fix the cause, and prove the improvement with before and after plans.

## Scope & Triggers
- **Use when:** slow page or endpoint caused by SQL, timeouts, high database CPU, growing tables, "add an index".
- **Do NOT use when:** designing new tables (DATABASE SCHEMA DESIGN), frontend speed (PERFORMANCE OPTIMIZATION), cache design (REDIS CACHING).

## 1. Non-Negotiable Guardrails
- Never tune by guessing. Get the plan first.
- `EXPLAIN ANALYZE` executes the statement. For writes, wrap in `begin; ... rollback;` (triggers with outside effects may still act).
- On a live PostgreSQL table use `create index concurrently` (not inside a transaction).
- Results must stay identical. Compare row counts and a sample.
- Change one thing, then measure again.

## 2. Standard Workflow
1. Find the worst query by total time (`pg_stat_statements`, platform query performance page, or slow log).
2. Capture the exact SQL with realistic parameters.
3. Run `explain (analyze, buffers) <query>;`.
4. Find the most expensive node and the biggest estimate error.
5. Apply the smallest fix.
6. Re-run and record time and buffers.

```sql
select calls, round(total_exec_time) as total_ms,
       round(mean_exec_time::numeric,1) as mean_ms, rows, query
from pg_stat_statements
order by total_exec_time desc
limit 10;
```

## 3. Reading Plans
- Read from the most indented node outward.
- `cost` is an estimate in arbitrary units; `actual time` is milliseconds.
- With loops > 1, multiply time and rows by loops.
- **Seq Scan:** fine on small tables or when most rows are needed. Bad when "Rows Removed by Filter" is huge.
- **Index Scan:** reads index then table.
- **Index Only Scan:** check "Heap Fetches"; high means vacuum is behind.
- **Bitmap Heap Scan:** medium-sized result. "lossy" suggests more work_mem.
- **Nested Loop:** great for few outer rows, terrible when the estimate said 1 and reality is 100000.
- **Hash Join:** large joins. Batches > 1 means it spilled to disk.
- **Merge Join:** both inputs sorted.
- **Sort "external merge Disk":** add an index that gives the order, or raise work_mem for that query.
- **Buffers:** "read" is from disk or OS cache; "hit" is from memory.

Estimate off by 10x or more: run `analyze table_name;`, raise statistics target, or create extended statistics for correlated columns.

SQLite: `explain query plan select ...;` — SCAN means full pass, SEARCH means index use, "USE TEMP B-TREE" means sorting.

## 4. Fix Patterns
- **Missing index:** equality columns first, then range or order.
- **Function on a column:** `where lower(email) = $1` needs an index on `lower(email)`.
- **Date filter:** use `created_at >= d and created_at < d + 1`, not `date(created_at) = d`.
- **Leading wildcard:** `like '%term%'` needs a trigram (`pg_trgm`) or full-text index.
- **SELECT *:** fetch only needed columns; consider `include (...)` for index-only scans.
- **Deep OFFSET:** use keyset pagination.
```sql
select id, title, created_at from posts
where (created_at, id) < ($1, $2)
order by created_at desc, id desc
limit 20;
```
- **N+1:** one query per row from app code → one join or `where id = any($1)`.
- **Latest row per group:** `distinct on`, or a lateral join with limit.
- **NOT IN with NULLs:** use `not exists`.
- **IN vs EXISTS:** test both; do not assume.
- **Unneeded DISTINCT:** usually hides a join that multiplies rows.
- **OR across columns:** try `union all` with separate indexes, excluding duplicates.
- **Exact count on big tables:** show "has next page" with limit n+1.
- **Heavy reports:** materialized view with `refresh ... concurrently` (needs a unique index).
- **RLS slow:** write `(select auth.uid()) = user_id` and index user_id; still filter by user in the query.

## 5. Database Health
- Dead rows and bloat: check `pg_stat_user_tables` for n_dead_tup and last_autovacuum.
- Lock waits look like slow queries: check `pg_stat_activity` wait_event and `pg_locks`.
- Set `statement_timeout` for app roles.
- Use a connection pooler for serverless apps.
- Unused indexes: `pg_stat_user_indexes.idx_scan = 0` over a long period, and not backing a constraint.

## 6. Report Format
- Query, cause (one line), fix, before ms, after ms, undo statement.

## 7. Verification Checklist
- Before and after plans captured on similar data size.
- Same results.
- Write speed acceptable after new indexes.
- Undo ready: `drop index concurrently if exists name;`.

## 8. Worked Examples

### Filter plus sort
Slow query:
```sql
select id, total from orders
where shop_id = $1 and status = 'paid'
order by created_at desc limit 20;
```
Symptom: Seq Scan then Sort. Fix:
```sql
create index concurrently orders_shop_paid_idx
on orders (shop_id, created_at desc) where status = 'paid';
```
Expected: Index Scan, no Sort node. A partial index needs a matching literal condition.

### N+1 counts
Instead of one count per post:
```sql
select p.id, p.title, count(c.id) as comments
from posts p
left join comments c on c.post_id = p.id
where p.author_id = $1
group by p.id;
```

### Latest three per parent
```sql
select p.id, c.*
from posts p
cross join lateral (
  select id, body, created_at from comments
  where post_id = p.id order by created_at desc limit 3
) c
where p.author_id = $1;
```

### Join that multiplies sums
Joining two child tables before `sum` double counts. Aggregate each child in its own subquery, then join.

### Large writes
- Batch updates by key range, a few thousand rows per transaction.
- Use multi-row insert or COPY for imports.
- Add `where col is distinct from new_value` to skip pointless updates.

### Endpoint level
- Count queries per request before tuning any single one.
- Run independent queries in parallel, within pool limits.
- Cache only after the query itself is reasonable.

## Gotchas
- **Tiny dev data:** index ignored → planner prefers seq scan → test with realistic volume.
- **Cold vs warm:** second run looks fixed → it was cached → compare buffers.
- **Failed concurrent index:** left INVALID → drop it and rebuild.
- **Type mismatch:** index skipped → cast on the column side → pass the right parameter type.
