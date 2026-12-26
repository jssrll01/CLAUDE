# POSTGRESQL SKILLS
Checked: 2026-12-26. Current major version is 19. Run `select version();` first: hosted platforms often run older versions.

## Purpose
Use PostgreSQL features, functions, triggers, transactions and backups safely.

## Scope & Triggers
- **Use when:** psql, SQL functions, triggers, extensions, full-text search, jsonb, backups, upgrades.
- **Do NOT use when:** table modeling (DATABASE SCHEMA DESIGN), slow queries (SQL QUERY OPTIMIZATION), Supabase setup (SUPABASE).

## 1. Non-Negotiable Guardrails
- Back up and test restore before destructive changes.
- Run `update`/`delete` inside a transaction after checking the same WHERE with `select`.
- Parameterize values. Dynamic SQL uses `format()` with `%I` for identifiers and `%L` or `using` for values.
- Apps never connect as superuser.

## 2. Useful Features
- **CTE and RETURNING:** move rows atomically.
- **Upsert:**
```sql
insert into settings (user_id, key, value) values ($1,$2,$3)
on conflict (user_id, key) do update set value = excluded.value
returning *;
```
- **MERGE** (15+), **window functions** (`row_number`, `sum() over`), **lateral joins**, `filter (where ...)`, `generate_series`.
- **jsonb:** `->`, `->>`, `@>`; GIN index for containment.
- **Full-text:** stored generated `tsvector` column plus GIN; query with `websearch_to_tsquery`.
- **Extensions:** pg_trgm (fuzzy), pgcrypto, citext, pg_stat_statements, pgvector (embeddings), pg_cron (schedules). Availability depends on the host.
- **Partitioning:** only for very large tables or time-based retention.
- **Version features:** 18 adds `uuidv7()`, virtual generated columns and temporal constraints. 19 adds `REPACK (CONCURRENTLY)`, `ON CONFLICT DO SELECT` and `GROUP BY ALL`.

## 3. Functions
```sql
create or replace function reserve_stock(p_id bigint, p_qty int)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare left_qty int;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'invalid quantity';
  end if;
  update public.products set stock = stock - p_qty
   where id = p_id and stock >= p_qty
  returning stock into left_qty;
  if not found then
    raise exception 'not enough stock';
  end if;
  return left_qty;
end $$;
```
- Mark volatility correctly: immutable, stable, volatile.
- `security definer` only when needed: fixed search_path, internal permission check, `revoke execute ... from public`.

## 4. Triggers
```sql
create or replace function touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger products_touch before update on public.products
for each row execute function public.touch_updated_at();
```
- BEFORE to change the row; AFTER for audit and side tables.
- Keep short. No network calls; write to an outbox table and let a worker send.
- Guard against recursive updates.

## 5. Transactions and Concurrency
- Default is read committed.
- Lock rows you will change: `select ... for update`.
- Job queue: `for update skip locked`.
- Serializable requires retrying serialization failures.
- Lock in a consistent order to avoid deadlocks.
- Set `lock_timeout` before migrations on live tables.
- Add large-table constraints as `not valid`, then `validate constraint`.

## 6. Roles
- Separate owner, migration and app roles. Grant least privilege, including default privileges.

## 7. Backups
```sh
pg_dump -Fc -d "$DATABASE_URL" -f "$HOME/backup-$(date +%Y%m%d-%H%M).dump"
pg_restore --list "$HOME/backup-FILE.dump" | head
pg_restore --no-owner -d "$TEST_DATABASE_URL" "$HOME/backup-FILE.dump"
```
- Alpine: `apk add postgresql-client`. pg_dump must not be older than the server's major version.
- Keep the URL in an environment variable, not in scripts or git.
- Keep copies off the phone. Encrypt backups with personal data.
- Production needs point-in-time recovery when losing a day is unacceptable.
- File storage is not inside a database dump.

## 8. Verification Checklist
- Function tested with valid, invalid and concurrent input.
- Restore proven into a separate database.
- Migration tested on a copy.

## 9. Advanced Patterns

### Job queue
```sql
update jobs set status = 'running', started_at = now()
where id = (
  select id from jobs
  where status = 'queued' and run_after <= now()
  order by run_after
  for update skip locked
  limit 1
)
returning *;
```
Add attempts, a retry delay, and recovery of jobs stuck in running.

### Full-text search
```sql
alter table posts add column search tsvector
  generated always as (
    to_tsvector('english', coalesce(title,'') || ' ' || coalesce(body,''))
  ) stored;
create index posts_search_idx on posts using gin (search);
select id, title from posts
where search @@ websearch_to_tsquery('english', $1) limit 20;
```
Adding a stored column rewrites the table; plan it on large ones.

### No double booking
```sql
create extension if not exists btree_gist;
create table bookings (
  id bigint generated always as identity primary key,
  room_id int not null,
  during tstzrange not null check (not isempty(during)),
  exclude using gist (room_id with =, during with &&)
);
```

### Safe dynamic SQL
```sql
execute format('select count(*) from public.%I where owner_id = $1', table_name)
  into total using owner;
```
Also check table_name against an allow-list.

### Reports
- Use `date_trunc` with an explicit time zone, such as 'Asia/Manila', for daily totals.
- Join `generate_series` to show days with zero.

## Gotchas
- **Sequence behind after import:** duplicate key → reset with `setval`.
- **Idle in transaction:** blocks vacuum and migrations → set a timeout.
- **timestamp without zone:** shifted times → use timestamptz.
- **Unquoted names:** folded to lowercase → use snake_case.
