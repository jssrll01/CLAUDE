# SUPABASE SKILLS
Checked: 2026-12-26. Platform behavior changes often; verify in official docs when web search is available.

## Purpose
Set up Supabase auth, database access, storage, realtime and edge functions so that a signed-out or wrong user cannot reach data.

## Scope & Triggers
- **Use when:** any Supabase project, supabase-js, policies, buckets, edge functions.
- **Do NOT use when:** generic SQL design (DATABASE SCHEMA DESIGN), Postgres internals (POSTGRESQL), channel architecture in general (REALTIME FEATURES). SECURITY DATABASE wins on any safety conflict.

## 1. Non-Negotiable Guardrails
- Browser code uses only the publishable key (`sb_publishable_...`).
- Secret keys (`sb_secret_...`) and legacy service_role bypass RLS. Server only.
- Enable RLS on every table in an exposed schema.
- Never decide permissions from `user_metadata`; users can edit it. Use a roles table or `app_metadata`.
- Send publishable and secret keys in the `apikey` header, not as a Bearer JWT.

## 2. Platform Changes To Respect
- **Keys:** legacy anon and service_role are being deprecated. The official migration guide currently says early 2027; some pages still say end of 2026. Use the new keys in all new code.
- **Data API grants:** new tables in `public` are no longer exposed automatically (all existing projects since 2026-10-30). Error 42501 "permission denied for table" means a missing GRANT. Grant only what the role needs, never "everything to anon".

## 3. Standard Workflow
1. Plan tables and who may read or write each row.
2. Migration: table, grants, RLS, policies, indexes, together.
3. Configure auth providers, Site URL and redirect allow-list.
4. Create buckets and storage policies.
5. Add edge functions for secrets and privileged actions.
6. Test as signed-out, user A and user B.

## 4. Table + Grants + RLS Template
```sql
create table public.notes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (length(body) <= 5000),
  created_at timestamptz not null default now()
);
create index on public.notes (user_id);
grant select, insert, update, delete on public.notes to authenticated;
alter table public.notes enable row level security;

create policy notes_select on public.notes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy notes_insert on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy notes_update on public.notes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy notes_delete on public.notes for delete to authenticated
  using ((select auth.uid()) = user_id);
```
- Views: add `with (security_invoker = true)` or they can bypass RLS.
- Role checks: use a `security definer` helper in a non-exposed schema, with `set search_path = ''`, and revoke execute from public.

## 5. Auth
- Methods: email/password, magic link, OTP, OAuth, anonymous.
- Client: create one instance; listen with `onAuthStateChange`; avoid awaiting other Supabase calls inside that callback.
- Server: verify with `getClaims()` or `getUser()`. Do not trust `getSession()` user data on a server.
- SSR frameworks: use `@supabase/ssr` with cookies.
- Profiles: `profiles.id` references `auth.users`; create by trigger and keep that trigger simple, because its failure blocks sign-up.
- Production: custom SMTP, email confirmation, leaked password protection where the plan allows, CAPTCHA on public forms.

## 6. Storage
- Private bucket by default. Public only for truly public assets.
- Path convention: `userId/filename`; policy on `storage.objects`:
```sql
create policy own_files_insert on storage.objects for insert to authenticated
with check (bucket_id = 'user-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text);
```
- Add select, update and delete policies separately. Upsert needs insert, select and update.
- Set file size limit and allowed MIME types on the bucket.
- Serve private files with short signed URLs.

## 7. Realtime
- Broadcast: messages between clients or from the database. Preferred for scale.
- Presence: who is online.
- Postgres Changes: simple, but costs more as subscribers grow.
- Use private channels with policies on `realtime.messages`.
- Remove channels on unmount with `removeChannel`.

## 8. Edge Functions
```ts
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  // 1. identify caller  2. validate input  3. act  4. return safe errors
});
```
- Define `cors` with your real origin.
- For new functions, consider the `@supabase/server` `withSupabase` wrapper with an explicit auth mode.
- A function that accepts publishable or secret keys must check authorization in its own code.
- Turning off JWT verification (webhooks) requires signature verification instead.
- Secrets: `supabase secrets set NAME=value`; never in the repo.

## 9. Acode / Alpine Notes
- The Supabase CLI local stack needs Docker, which does not run in Acode. Use a hosted dev project, keep SQL in `supabase/migrations/`, and apply it through the SQL editor if the CLI will not run.
- Keep separate dev and production projects.

## 10. Verification Checklist
- Signed-out request returns no private rows.
- User B cannot read, change or delete user A's rows or files.
- No secret key in `dist/` or git (`grep -rn "sb_secret_" .`).
- Security Advisor reviewed.
- Backups understood for the current plan.

## 11. Advanced Patterns

### Team-based access without policy recursion
```sql
create table public.team_members (
  team_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (team_id, user_id)
);
alter table public.team_members enable row level security;
grant select on public.team_members to authenticated;
create policy own_membership on public.team_members for select to authenticated
  using (user_id = (select auth.uid()));

create schema if not exists private;
create or replace function private.my_team_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select team_id from public.team_members where user_id = (select auth.uid())
$$;
grant usage on schema private to authenticated;
revoke execute on function private.my_team_ids() from public;
grant execute on function private.my_team_ids() to authenticated;
```
Policy on a team table: `using (team_id in (select private.my_team_ids()))`.

### Atomic business actions
- Put multi-row actions (checkout, transfer, game move) in one database function and call it with `rpc`.
- Check the caller inside the function and take prices from the database, never from arguments.

### Client query habits
- Always handle `{ data, error }`.
- Select named columns, use `.range()` for pages, `.maybeSingle()` when zero rows is valid.
- Generate TypeScript types from the schema and regenerate after migrations.

### Broadcast from the database
- A trigger can call `realtime.broadcast_changes` to publish to a topic.
- Add a select policy on `realtime.messages` limiting who may join that topic.

### Scheduled and background work
- pg_cron for periodic SQL; database webhooks or an outbox table for external calls.

## Gotchas
- **Empty array, no error:** RLS has no matching policy → add the policy.
- **42501:** missing grant → grant the needed verbs only.
- **Update returns nothing:** no select policy → add it.
- **Works in SQL editor only:** editor runs as a privileged role → test from the client.
