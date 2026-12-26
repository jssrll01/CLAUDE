# NEXTJS SKILLS
Checked: 2026-12-26. Current line is Next.js 16 (16.5.x); 15 receives security fixes through 2027-01-31. Verify before upgrading.

## Purpose
Build App Router projects with correct server/client boundaries, explicit caching, safe mutations and reliable deployment. A verified result passes `next build`, leaks no secrets to the client and authorizes every server entry point.

## Scope & Triggers
- **Use when:** Next.js routing, server components, server actions, caching, metadata, deployment.
- **Do NOT use when:** client-only Vite apps (VITE, REACT PATTERNS), content-first static sites (consider ASTRO).

## 1. Non-Negotiable Guardrails
- Read `package.json` first; APIs differ between majors.
- Keep Next, React and React DOM on patched releases. Server Components had critical vulnerabilities in December 2025; check advisories.
- Every Server Action and Route Handler authenticates, authorizes and validates. They are public endpoints.
- Secrets never use the `NEXT_PUBLIC_` prefix.
- Modules with secrets or database access start with `import "server-only";`.
- Proxy is not the only auth check; verify again where data is read.

## 2. What Changed in 16
- `middleware.ts` is now `proxy.ts` (export `proxy`), running on Node.
- `params`, `searchParams`, `cookies()`, `headers()`, `draftMode()` are async only.
- Turbopack is the default for `dev` and `build`; `--webpack` opts out.
- `next lint` is removed; run ESLint or Biome directly.
- Caching is opt-in with Cache Components (`cacheComponents: true`) and `'use cache'`.
- Node 20.9+ required; use 22, 24 or 26 in production.

## 3. Structure
```text
app/
  layout.tsx            root html/body
  page.tsx              /
  loading.tsx           route fallback
  error.tsx             route error boundary (client)
  not-found.tsx
  (shop)/products/page.tsx
  products/[id]/page.tsx
  api/webhooks/route.ts
components/
lib/                    server-only data access, auth, validation
proxy.ts
next.config.ts
```
- `(group)` folders organize without changing URLs. `_folder` is private. `[...slug]` catches all. `@slot` is a parallel route.

## 4. Server and Client Components
- Components are Server Components by default: they can query data and use secrets, but cannot use state, effects or browser APIs.
- Add `"use client"` only to the smallest interactive leaf.
- Pass serializable props from server to client. Never pass a whole database row; select fields.
- A client component can render server content received as `children`.

```tsx
// app/products/[id]/page.tsx
import { notFound } from "next/navigation";
import { getProduct } from "@/lib/products";
import { AddToCart } from "@/components/add-to-cart";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) notFound();
  return (
    <main>
      <h1>{product.name}</h1>
      <AddToCart productId={product.id} />
    </main>
  );
}
```

## 5. Data Fetching and Streaming
- Fetch in Server Components; start independent requests together with `Promise.all`.
- Deduplicate per request with React `cache()`.
- Wrap slow regions in `<Suspense>` so the shell renders first.
```tsx
<Suspense fallback={<ReviewsSkeleton />}>
  <Reviews productId={id} />
</Suspense>
```

## 6. Caching (Cache Components)
```ts
// next.config.ts
import type { NextConfig } from "next";
const config: NextConfig = { cacheComponents: true };
export default config;
```
```ts
import { cacheLife, cacheTag } from "next/cache";

export async function getCatalog() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return db.product.findMany({ where: { published: true } });
}
```
- Never cache per-user data in a shared cache. Read cookies outside the cached function and pass only safe arguments.
- After a mutation: `updateTag("catalog")` in a Server Action for read-your-writes, or `revalidateTag("catalog", "max")` for stale-while-revalidate.
- Without Cache Components, follow the older model (`revalidate`, `fetch` options) and do not mix the two.

## 7. Server Actions
```ts
"use server";
import { z } from "zod";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const Input = z.object({ title: z.string().trim().min(1).max(120) });

export async function createPost(_prev: { error?: string }, formData: FormData) {
  const user = await requireUser();
  const parsed = Input.safeParse({ title: formData.get("title") });
  if (!parsed.success) return { error: "Title is required (120 characters max)." };
  await db.post.create({ data: { ...parsed.data, authorId: user.id } });
  updateTag("posts");
  redirect("/posts");
}
```
- `redirect` and `notFound` throw; do not swallow them in a broad `try/catch`.

## 8. Route Handlers
Use for webhooks, public APIs and non-React clients.
```ts
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("x-signature"))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  return Response.json({ ok: true });
}
```

## 9. Proxy, Metadata, Assets
```ts
// proxy.ts
import { NextResponse, type NextRequest } from "next/server";
export function proxy(request: NextRequest) {
  if (!request.cookies.has("session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}
export const config = { matcher: ["/account/:path*"] };
```
- `export const metadata` or `generateMetadata`; add `sitemap.ts`, `robots.ts`, `opengraph-image`.
- `next/image` with `sizes`; allow remote hosts narrowly in `images.remotePatterns`.
- `next/font` for self-hosted fonts.

## 10. Deployment
- Vercel: simplest; set environment variables per environment.
- Node server or Docker: `output: "standalone"`; copy `public` and `.next/static` beside the server.
- Cloudflare: use the OpenNext adapter and test runtime compatibility.
- Static only: `output: "export"` (no server actions, proxy or ISR).
- Multiple instances need a shared cache handler.

## 11. Phone / Alpine Notes
- Production builds are memory heavy. If the phone kills the process, try `npx next build --webpack`, or build in GitHub Actions or the host instead.
- If the native SWC or Turbopack binary fails on musl, use the exact error and build in CI.

## 12. Verification Checklist
- [ ] `npx tsc --noEmit` and `npm run build` pass; review the route table (static vs dynamic).
- [ ] Signed-out requests to actions and handlers are rejected.
- [ ] No secret appears in client chunks.
- [ ] Loading, error and not-found states exist.

## Gotchas
- **Hydration mismatch:** `Date.now()`, random or `localStorage` during render → read after mount.
- **"You're importing a component that needs useState":** missing `"use client"` on the leaf.
- **Data never updates:** cached without a tag or invalidation.
- **Everything became client:** `"use client"` placed on the layout → push it down.
- **Env var undefined in browser:** `NEXT_PUBLIC_` values are inlined at build time; rebuild after changing.
