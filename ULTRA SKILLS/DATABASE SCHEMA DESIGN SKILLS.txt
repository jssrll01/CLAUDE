# DATABASE SCHEMA DESIGN SKILLS

## Purpose
Design tables, relationships, constraints and indexes that keep data correct as an app grows. A verified result is a migration that runs on an empty database, rejects bad data by itself, and has an index for every important query.

## Scope & Triggers
- **Use when:** new app data model, new table or column, relationships, multi-tenant design, migration planning, "where should I store this".
- **Do NOT use when:** fixing a slow query (SQL QUERY OPTIMIZATION), access control (SECURITY DATABASE), engine features (POSTGRESQL, SQLITE), platform setup (SUPABASE, FIREBASE).

## 1. Non-Negotiable Guardrails
- Every table has a primary key.
- The database enforces integrity; app validation is extra, never the only guard.
- Never store money in float. Use integer minor units (centavos) or numeric(12,2), with a currency column.
- Store instants as timestamptz (UTC). Use date for calendar days.
- Every change is a new migration file. Never edit an applied migration.
- Never drop or rename a column in the same release that stops using it.

## 2. Standard Workflow
1. List the nouns (entities) and the actions users take on them.
2. List the 5-10 most frequent queries. These decide the indexes.
3. Draw relationships: 1:1, 1:N, N:M.
4. Normalize to third normal form.
5. Add constraints, then foreign key actions, then indexes.
6. Write the migration and a small seed with edge cases.
7. Try to insert bad data and confirm it is rejected.

## 3. Patterns

### Keys
- Default: `bigint generated always as identity` for internal tables.
- Use UUIDv7 for IDs made on the client, offline, or shown in URLs (PostgreSQL 18+ has `uuidv7()`). Random UUIDv4 scatters index writes.
- A hard-to-guess ID is not authorization.
- Keep natural values (email, SKU) as UNIQUE columns, not as primary keys.

### Relationships
- 1:N: foreign key on the "many" side.
- N:M: junction table with a composite primary key, plus any data about the link (role, joined_at).
- 1:1: foreign key that is also UNIQUE or the primary key.
- Tree: parent_id self-reference; block cycles in a trigger or in app logic.
- Polymorphic ("target_type + target_id") loses foreign keys. Prefer one nullable FK per target with a CHECK that exactly one is set.

### ON DELETE
- CASCADE: child has no meaning alone (order_items).
- RESTRICT: child is a record that must survive (invoices).
- SET NULL: optional link (assigned_to).

### Constraints
```sql
create table products (
  id bigint generated always as identity primary key,
  shop_id bigint not null references shops(id) on delete cascade,
  sku text not null,
  name text not null check (length(trim(name)) between 1 and 120),
  price_cents integer not null check (price_cents >= 0),
  stock integer not null default 0 check (stock >= 0),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, sku)
);
```
- Columns are NOT NULL unless "unknown" is a real state.
- Status lists that change often belong in a lookup table, not an enum.
- Overlapping bookings: use an exclusion constraint (or `WITHOUT OVERLAPS` on PostgreSQL 18+), never a check-then-insert in code.

### Indexes
- PostgreSQL does not index foreign key columns automatically. Index those you join or delete by.
- Composite order: equality columns first, then the range or sort column: `(shop_id, status, created_at desc)`.
- Partial index for a hot subset: `where status = 'active'`.
- Unique on a soft-deleted table: `create unique index ... where deleted_at is null`.
- Case-insensitive email: unique index on `lower(email)`.
- Each index costs writes and space. Add for a known query only.

### History and money
- Copy price, name and tax into order lines at purchase time.
- Balances and stock: keep an append-only ledger; a cached total is updated in the same transaction.
- Payments: UNIQUE on the provider event ID so a repeated webhook cannot apply twice.

### Multi-tenant
- Put tenant_id on every tenant table and lead composite indexes with it.
- Use composite foreign keys (tenant_id, id) so rows cannot link across tenants.

### JSON
- Use jsonb for truly variable attributes. Anything you filter, join or constrain gets a real column.

### Safe change (expand, migrate, contract)
1. Add the new column as nullable.
2. Write to both old and new.
3. Backfill in small batches.
4. Read from new, then add constraints.
5. Remove the old column in a later release.

## 4. Verification Checklist
- Migration runs on an empty database and on a copy with data.
- Duplicate, negative, null and orphan inserts all fail.
- Every frequent query has a matching index.
- Every FK has a chosen ON DELETE action.
- A rollback or restore path is written down.

## 6. Advanced Modeling Recipes

### Roles and membership (teams, shops, organizations)
```sql
create table orgs (
  id bigint generated always as identity primary key,
  name text not null
);
create table members (
  org_id bigint not null references orgs(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner','admin','staff')),
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index members_user_idx on members (user_id);
```
- Ask early whether a user can belong to many orgs. Changing this later is expensive.
- Protect the last owner from removal.

### Orders
```sql
create table orders (
  id bigint generated always as identity primary key,
  buyer_id uuid not null,
  status text not null default 'pending'
    check (status in ('pending','paid','fulfilled','cancelled','refunded')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (buyer_id, idempotency_key)
);
create table order_items (
  order_id bigint not null references orders(id) on delete cascade,
  line_no integer not null,
  product_name text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  qty integer not null check (qty > 0),
  primary key (order_id, line_no)
);
```
- List the allowed status transitions and enforce them in one place.

### Audit and versions
- Audit table: actor, action, entity, entity_id, old and new values, time. Insert only.
- Versioned documents: (document_id, version) as primary key; reject stale updates with a version check.

### Data lifecycle
- Decide retention per table: keep, archive, anonymize or delete.
- Keep personal data in few places so deletion requests are practical.

### Design output format
Give the entity list, relationship lines, migration SQL, index list with the query each serves, and open questions.

## Gotchas
- **NULL in unique:** several NULLs are allowed → NULL never equals NULL → use NOT NULL or `unique nulls not distinct` (PostgreSQL 15+).
- **Soft delete leak:** deleted rows show up → a query forgot the filter → use a view.
- **Comma lists in a column:** cannot join or constrain → use a junction table.
- **Count-then-insert limits:** two users pass at once → race → use a constraint or row lock.
