# API DESIGN SKILLS

## Purpose
Design HTTP APIs that are predictable, safe and easy to change without breaking clients. A task is done when routes, status codes, errors, pagination and validation follow one contract.

## Scope & Triggers
- **Use when:** adding or changing endpoints, planning a backend, defining response shapes, paginating, versioning, documenting an API.
- **Do NOT use when:** deep security hardening (SECURITY files), payment and webhook providers (INTEGRATIONS), database tuning.

## 1. Non-Negotiable Guardrails
- Authenticate and authorize every non-public route on the server, including ownership of the record.
- Validate params, query and body before use.
- Never return password hashes, tokens, internal notes or other users' data.
- Never send stack traces or SQL errors to the client.
- Never put secrets or personal data in URLs.
- Never change data with a GET request.
- Every list endpoint has a maximum page size.

## 2. Workflow
1. List the things (resources) and what each user role may do with them.
2. Write the route table.
3. Define request, response and error shapes.
4. Validate, authorize, then run logic.
5. Test success, bad input, no login, wrong owner, missing record.
6. Document it.

## 3. Routes
- Use plural nouns: `/orders`, `/orders/{id}`.
- Nest one level at most: `/orders/{id}/items`.
- Lowercase with hyphens: `/payment-methods`.
- Actions that are not CRUD: `POST /orders/{id}/cancel`.
- Filtering goes in the query: `/orders?status=paid&sort=-created_at`.
- Pick one JSON field style (`camelCase`) and keep it everywhere.

| Method | Route | Purpose | Success |
|---|---|---|---|
| GET | /tasks | List | 200 |
| POST | /tasks | Create | 201 + Location header |
| GET | /tasks/{id} | Read | 200 |
| PATCH | /tasks/{id} | Partial update | 200 |
| PUT | /tasks/{id} | Full replace | 200 |
| DELETE | /tasks/{id} | Delete | 204 |

GET, PUT and DELETE are idempotent by design. POST is not.

## 4. Status Codes
| Code | Use when |
|---|---|
| 200 | Success with a body |
| 201 | Created |
| 202 | Accepted, work continues later |
| 204 | Success, no body |
| 400 | Malformed request |
| 401 | Not logged in or bad token |
| 403 | Logged in but not allowed |
| 404 | Not found (also use to hide others' records) |
| 409 | Conflict, such as a duplicate |
| 422 | Well formed but fails validation |
| 429 | Rate limited, send Retry-After |
| 500 | Unexpected server error |
| 503 | Temporarily unavailable |

Never return 200 with `"success": false`.

## 5. Response Shapes
Single record:
```json
{ "data": { "id": "t_123", "title": "Buy rice", "createdAt": "2026-01-15T08:30:00Z" } }
```
List:
```json
{ "data": [], "page": { "nextCursor": null, "hasMore": false } }
```
Errors follow Problem Details (RFC 9457), with content type `application/problem+json`:
```json
{
  "type": "https://example.com/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "errors": [{ "field": "title", "message": "Title is required" }],
  "requestId": "req_8f2a"
}
```
(`example.com` is a placeholder for the project's own domain.)

## 6. Data Conventions
- Dates: ISO 8601 in UTC. Convert to Asia/Manila only when displaying.
- Money: integer in the smallest unit plus currency, such as `{ "amount": 12550, "currency": "PHP" }` for 125.50 pesos.
- IDs: strings. Do not rely on them being secret.
- Empty list is `[]`, never `null`.
- Booleans are booleans, not `"true"`.

## 7. Validation and Handler Pattern (Hono + Zod)
```ts
import { Hono } from "hono";
import { z } from "zod";

type Env = { Variables: { userId: string } };
const app = new Hono<Env>();

const NewTask = z.object({ title: z.string().trim().min(1).max(120) }).strict();

app.post("/v1/tasks", async (c) => {
  const userId = c.get("userId");
  if (!userId) return c.json({ title: "Unauthorized", status: 401 }, 401);

  const body = await c.req.json().catch(() => null);
  const parsed = NewTask.safeParse(body);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return c.json({ title: "Validation failed", status: 422, errors }, 422);
  }

  const task = await createTask({ ...parsed.data, ownerId: userId });
  c.header("Location", `/v1/tasks/${task.id}`);
  return c.json({ data: task }, 201);
});
```
`createTask` is the project's own data function. `userId` must be set by auth middleware that verifies the session. Take the owner from the session, never from the body. Return `application/problem+json` through one shared error helper.

## 8. Pagination
**Cursor** (default for feeds and large or changing data):
`GET /tasks?limit=20&cursor=abc`
```sql
SELECT id, title, created_at FROM tasks
WHERE owner_id = $1 AND (created_at, id) < ($2, $3)
ORDER BY created_at DESC, id DESC
LIMIT 21;
```
- The first page omits the cursor condition.
- Fetch limit + 1 to know if more exists.
- Sort by a unique tie-breaker (`id`).
- Index `(owner_id, created_at, id)`.

**Offset** (small admin tables that need page numbers): `?page=2&limit=20`. It can skip or repeat rows when data changes and slows on deep pages.

Default limit 20, maximum 100. Allow only listed sort and filter fields.

## 9. Idempotency
For orders, payments and anything costly, accept an `Idempotency-Key` header.
1. Store key, user, request hash and response.
2. Same key and same body: return the stored response.
3. Same key, different body: 422.
4. Use a unique database constraint so two parallel requests cannot both run.

## 10. Versioning
- Start with `/v1`.
- Safe (no new version): adding optional request fields, adding response fields, adding endpoints.
- Breaking (new version or migration plan): removing or renaming fields, changing types or meaning, making a field required.
- Before removing: add the new field, move clients, watch usage, then remove.
- Installed APKs may stay old for months, so keep old versions working or force an update clearly.

## 11. Protection and Caching
- Rate limit login, signup, password reset and expensive routes harder than reads.
- Set a request body size limit.
- CORS: list exact allowed origins. CORS is not authentication.
- Private responses: `Cache-Control: no-store`.
- Public data: short `max-age` with `ETag`.
- Add a request ID to logs and errors. Do not log tokens or passwords.

## 12. Documentation
Per endpoint: method and path, who can call it, params and body, example response, error codes, rate limit. Keep it in `docs/api.md` or an OpenAPI file and update it in the same commit as the code.

## 13. Lesson: fixing a bad endpoint
Bad: `GET /deleteUserOrder?id=5` returns 200 `{ "ok": false }`.
Problems: GET changes data, verb in the path, no ownership check shown, false success status.
Good: `DELETE /v1/orders/5`, session verified, owner checked, 204 on success, 404 if it is not theirs, 409 if a shipped order cannot be deleted.

## 14. Verification Checklist
- [ ] Every route has an access rule.
- [ ] Another user's ID returns 404 or 403.
- [ ] Invalid input returns 422 with field errors.
- [ ] Lists are limited and ordered.
- [ ] Error shape is the same everywhere.
- [ ] No internal fields in responses.
- [ ] Docs match the code.

## Gotchas
- **Returning the database row:** new columns leak. Select or map fields explicitly.
- **Mass assignment:** spreading the raw body lets users set `role` or `ownerId`. Use a strict schema.
- **Trusting client totals:** recompute prices on the server.
- **Unbounded search:** limit query length and results.
- **Silent breaking change:** renaming a field breaks older apps even if your web app works.
