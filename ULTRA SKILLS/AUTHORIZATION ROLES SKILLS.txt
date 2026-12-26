# AUTHORIZATION ROLES SKILLS
Checked: 2026-12-26.

## Purpose
Decide who may do what to which record, and enforce it on the server. A verified result denies every request that no rule explicitly allows.

## Scope & Triggers
- **Use when:** roles, permissions, teams, organizations, ownership, admin areas, invites, RLS, "only the owner can".
- **Do NOT use when:** proving identity (AUTHENTICATION), admin screen layout (ADMIN DASHBOARD).

## 1. Non-Negotiable Guardrails
- Deny by default.
- Check on the server for EVERY read and write, including exports, files, search, realtime and background jobs.
- Never take role, userId, tenantId or price from the client as truth.
- Scope queries by owner or tenant; do not fetch first and filter in the UI.
- Never let a user raise their own role.
- Service role or admin SDK keys bypass rules; code using them must check permission itself.
- SECURITY files still apply.

## 2. Standard Workflow
1. List actors (guest, member, manager, admin, owner, system).
2. List resources and actions.
3. Fill the permission matrix and get the user's approval.
4. Write ONE policy module; call it from every entry point.
5. Add database enforcement (RLS or constraints) as a second wall.
6. Hide or disable UI from the same matrix.
7. Test every cell, especially the denials.

## 3. Models
| Model | Use when |
|---|---|
| Ownership only | personal apps: each row has one owner |
| Role based (RBAC) | a few fixed job types |
| RBAC per tenant | SaaS: a user's role differs per organization |
| Attribute rules | decisions depend on status, amount, branch, time |
| Relationship based | nested sharing like folders and documents |
Start with the smallest that fits. Most apps need RBAC plus ownership.

## 4. Permission Matrix
| Action | guest | member | manager | admin |
|---|---|---|---|---|
| order.read | no | own | branch | all in org |
| order.create | no | yes | yes | yes |
| order.refund | no | no | branch, under limit | yes |
| member.invite | no | no | no | yes |
| role.change | no | no | no | yes, not above self |

## 5. Data Model (multi-tenant)
```sql
create table organizations (id uuid primary key default gen_random_uuid(), name text not null);
create table memberships (
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('member','manager','admin','owner')),
  primary key (org_id, user_id)
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  created_by uuid not null,
  status text not null default 'open',
  total_cents integer not null check (total_cents >= 0)
);
create index orders_org_idx on orders (org_id);
create index memberships_user_idx on memberships (user_id);
```

## 6. Central Policy Module
```ts
export type Role = 'member' | 'manager' | 'admin' | 'owner'
export type Actor = { userId: string; orgId: string; role: Role }
type Order = { orgId: string; createdBy: string; status: string; totalCents: number }

const RANK: Record<Role, number> = { member: 1, manager: 2, admin: 3, owner: 4 }
const atLeast = (a: Actor, r: Role) => RANK[a.role] >= RANK[r]

const sameOrg = (a: Actor, o: Order) => a.orgId === o.orgId

export const policy = {
  'order.read': (a: Actor, o: Order) =>
    sameOrg(a, o) && (o.createdBy === a.userId || atLeast(a, 'manager')),
  'order.cancel': (a: Actor, o: Order) =>
    sameOrg(a, o) && o.status === 'open' && (o.createdBy === a.userId || atLeast(a, 'manager')),
  'order.refund': (a: Actor, o: Order) =>
    sameOrg(a, o) && o.status === 'paid' &&
    (atLeast(a, 'admin') || (a.role === 'manager' && o.totalCents <= 500_000)),
} as const

export class Forbidden extends Error {}
export function authorize(a: Actor, action: keyof typeof policy, o: Order) {
  if (!policy[action](a, o)) throw new Forbidden(action)
}
```
Ranks suit strictly nested roles. If roles are not nested (cashier vs stock clerk), map each role to a set of permission strings instead.

## 7. Enforcing In Handlers
```ts
export async function cancelOrder(req: Request, orderId: string) {
  const session = await requireSession(req)                 // 401 if none
  const actor = await loadActor(session.userId, req)        // membership read from DB
  const order = await db.orders.findInOrg(orderId, actor.orgId)
  if (!order) return new Response(null, { status: 404 })
  authorize(actor, 'order.cancel', order)                   // 403
  const changed = await db.orders.cancelIfOpen(orderId, actor.orgId)
  return changed ? new Response(null, { status: 204 }) : new Response(null, { status: 409 })
}
```
- The requested org id may come from the URL, but membership is verified from the database.
- Put the state condition in the `update ... where status = 'open'` to stop races.
- 401: not signed in. 403: known user, action denied. 404: do not reveal records of other tenants.
- Allow-list writable fields; never spread the request body into an update (mass assignment).

## 8. Database Enforcement (Supabase / Postgres RLS)
```sql
create schema if not exists private;

create or replace function private.role_in(target_org uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.memberships m
  where m.org_id = target_org and m.user_id = (select auth.uid())
$$;
grant usage on schema private to authenticated;
grant execute on function private.role_in(uuid) to authenticated;

alter table public.orders enable row level security;
alter table public.memberships enable row level security;

create policy orders_read on public.orders for select to authenticated
using (
  private.role_in(org_id) in ('manager','admin','owner')
  or (created_by = (select auth.uid()) and private.role_in(org_id) is not null)
);

create policy orders_insert on public.orders for insert to authenticated
with check (created_by = (select auth.uid()) and private.role_in(org_id) is not null
  and status = 'open');

create policy memberships_self on public.memberships for select to authenticated
using (user_id = (select auth.uid()));
```
- A policy that queries its own table recurses; the security definer function avoids it.
- `update` needs both `using` and `with check`.
- Policies filter rows, not columns. Restrict columns with column grants or an RPC.
- Views bypass RLS unless created `with (security_invoker = true)`.
- Put roles used by policies in your tables or `app_metadata`, never `user_metadata`.
For Firebase, express the same matrix in security rules and set custom claims from the server only.

## 9. Admin Boundaries
- Admin routes and APIs are separate, each request checked; a secret URL is not protection.
- Require MFA and short sessions for admins.
- Roles cannot grant above their own rank; users cannot edit their own role.
- Protect the last owner from removal or demotion (transaction or trigger).
- Destructive actions: confirm, re-authenticate, prefer soft delete.
- Support impersonation: explicit, time limited, visible banner, logged, no password or payment changes.
- First admin is created by a one-off server command, not a public endpoint.

## 10. Invites And Removal
- Invite token: random, hashed, expiring, single use, bound to the invited email and a fixed role.
- On removal or demotion, the change applies to the next request. If roles sit in a JWT, keep it short or check the database for sensitive actions.
- Also revoke API keys, push subscriptions and realtime channel access.

## 11. Audit Log
Record actor, action, target, org, before and after, time, IP. Append only; no secrets. Write it in the same transaction as the change.

## 12. UI
- Get the user's permissions from the server and render from them.
- Hide what a role never has; disable with a reason what is temporarily unavailable.
- Handle 403 with a clear message, not a blank screen.

## 13. Matrix Tests
```ts
import { describe, it, expect } from 'vitest'
import { policy, type Actor } from './policy'

const order = { orgId: 'o1', createdBy: 'u1', status: 'paid', totalCents: 600_000 }
const actor = (role: Actor['role'], orgId = 'o1'): Actor => ({ userId: 'u2', orgId, role })

describe('order.refund', () => {
  it.each([
    ['member', false], ['manager', false], ['admin', true], ['owner', true],
  ] as const)('%s -> %s', (role, allowed) => {
    expect(policy['order.refund'](actor(role), order)).toBe(allowed)
  })
  it('denies an admin of another org', () => {
    expect(policy['order.refund'](actor('admin', 'o2'), order)).toBe(false)
  })
})
```
Also test through the API with two real accounts in two orgs: swap ids in URLs and bodies.

## 14. Verification Checklist
- [ ] Every endpoint, job and channel names its required permission.
- [ ] Cross-tenant and cross-user ids are rejected.
- [ ] Self role change fails.
- [ ] RLS or rules enabled on every exposed table.
- [ ] Denials tested, not only success.

## Gotchas
- **IDOR:** `/orders/123` returns anyone's order → scope the query by tenant and owner.
- **List leaks:** detail is protected, search or export is not → reuse the same scope everywhere.
- **Global `isAdmin`:** an org admin sees all orgs → role belongs to the membership.
- **Middleware only:** a new route skips it → check inside the handler or data layer too.
- **Cached responses:** another user's data served → `Cache-Control: private, no-store` and per-user cache keys.
- **SQL tested as superuser:** RLS looks fine → test as the `authenticated` role with a real user.
