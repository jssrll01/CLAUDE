# SVELTE SKILLS
Checked: 2026-12-26. Current lines: Svelte 5 (runes) and SvelteKit 3. Many existing projects are on Kit 2; check `package.json` first.

## Purpose
Build SvelteKit apps with runes, server load functions, progressive forms and the right adapter. A verified result passes `svelte-check`, works without client JavaScript for core forms and keeps secrets on the server.

## Scope & Triggers
- **Use when:** `.svelte` files, SvelteKit routing, stores and runes, form actions, adapters, Kit 2 to 3 migration.
- **Do NOT use when:** React or Vue projects, content-only sites (ASTRO).

## 1. Non-Negotiable Guardrails
- Check the Kit major before writing imports or config.
- Never keep per-user data in module-level variables on the server; it leaks between requests.
- Authorize inside every server load, action and endpoint.
- Private environment values are imported only in server code.
- Do not mix legacy `$:` and `export let` with runes in one component.

## 2. Structure
```text
src/routes/+layout.svelte
src/routes/+page.svelte
src/routes/+page.server.js     load + actions
src/routes/+error.svelte
src/routes/api/items/+server.js
src/lib/                       shared code
src/hooks.server.js            auth, headers
vite.config.js
```

## 3. Runes
```svelte
<script>
  let { title, items = [], onselect } = $props();
  let query = $state("");
  let visible = $derived(items.filter((i) => i.name.toLowerCase().includes(query.toLowerCase())));

  $effect(() => {
    document.title = `${title} (${visible.length})`;
  });
</script>

<label for="q">Search</label>
<input id="q" bind:value={query} />
<ul>
  {#each visible as item (item.id)}
    <li><button type="button" onclick={() => onselect?.(item)}>{item.name}</button></li>
  {:else}
    <li>No matches</li>
  {/each}
</ul>
```
- `$state` deep-proxies objects and arrays; use `$state.raw` for large data replaced wholesale.
- `$derived.by(() => { ... })` for multi-line logic. Prefer derived over effects.
- `$bindable()` for two-way props.
- Events are attributes (`onclick`). Snippets and `{@render children()}` replace slots.

## 4. Shared State
```js
// src/lib/cart.svelte.js
export function createCart() {
  let lines = $state([]);
  return {
    get lines() { return lines; },
    add(item) { lines.push(item); },
    clear() { lines.length = 0; },
  };
}
```
- Provide per-request instances with context (`createContext`, or `setContext`/`getContext`).
- Classic `writable` stores still work and suit stream-like values.

## 5. Loading Data
```js
// +page.server.js
import { error, redirect } from "@sveltejs/kit";
import { db } from "#lib/server/db.js";   // Kit 2: "$lib/server/db"

export async function load({ locals, params }) {
  if (!locals.user) redirect(303, "/login");
  const order = await db.order.find(params.id, locals.user.id);
  if (!order) error(404, "Order not found");
  return { order };
}
```
- `+page.server.js` for database and secrets; `+page.js` for public data that may run in the browser.
- Components receive `let { data, form } = $props();`.
- Current page info comes from `page` in `$app/state`.

## 6. Forms and Actions
```js
import { fail } from "@sveltejs/kit";
export const actions = {
  create: async ({ request, locals }) => {
    if (!locals.user) return fail(401, { message: "Sign in first." });
    const form = await request.formData();
    const title = String(form.get("title") ?? "").trim();
    if (!title) return fail(400, { title, message: "Title is required." });
    await locals.db.createTask(locals.user.id, title);
    return { success: true };
  },
};
```
```svelte
<script>
  import { enhance } from "$app/forms";
  let { form } = $props();
  let pending = $state(false);
</script>

<form method="POST" action="?/create" use:enhance={() => {
  pending = true;
  return async ({ update }) => { await update(); pending = false; };
}}>
  <label for="title">Task</label>
  <input id="title" name="title" value={form?.title ?? ""} />
  {#if form?.message}<p role="alert">{form.message}</p>{/if}
  <button disabled={pending}>{pending ? "Saving" : "Add"}</button>
</form>
```

## 7. Hooks and Endpoints
```js
// hooks.server.js
export async function handle({ event, resolve }) {
  event.locals.user = await readSession(event.cookies.get("session"));
  const response = await resolve(event);
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
```
```js
// +server.js
export async function GET({ locals }) {
  if (!locals.user) return Response.json({ ok: false }, { status: 401 });
  return Response.json({ ok: true, data: await list(locals.user.id) });
}
```

## 8. Kit 2 to Kit 3
Requirements: Node 22.17+, TypeScript 6+, Svelte 5.57.1+, Vite 8.0.12+.
1. Update to the latest 2.x, commit, then run `npx sv migrate sveltekit-3` and review.
2. Config moves from `svelte.config.js` into `sveltekit({...})` in `vite.config.js`.
3. `$lib` becomes `#lib` (declared in `package.json` `imports`), with file extensions.
4. `$app/stores` is removed → `$app/state`. `$app/environment` → `$app/env`.
5. `$env/*` is deprecated → `$app/env/private` and `$app/env/public`.
6. `goto` options changed (`refreshAll`, `reset`, `replace`); `invalidateAll` → `refreshAll`.
7. Param matchers move to `src/params.ts`.
Remote functions remain experimental; do not use them without the user agreeing.

## 9. Adapters and Deployment
| Target | Adapter |
|---|---|
| Node server | `@sveltejs/adapter-node` |
| Static site | `@sveltejs/adapter-static` with `export const prerender = true` |
| Vercel | `@sveltejs/adapter-vercel` |
| Netlify | `@sveltejs/adapter-netlify` |
| Cloudflare Workers | `@sveltejs/adapter-cloudflare` |
- Adapter majors must match the Kit major.

## 10. Page Options and Performance
- `prerender` for unchanging pages, `ssr = false` only for true client apps.
- `data-sveltekit-preload-data="hover"` for instant navigation.
- Stream slow data by returning an unawaited promise from `load` and using `{#await}`; attach a catch.

## 11. Verification Checklist
- [ ] `npx svelte-check` and `npm run build` pass.
- [ ] Forms submit with JavaScript disabled.
- [ ] Protected routes reject direct requests.
- [ ] `npm run preview` works with the chosen adapter.

## Gotchas
- **Value not updating:** plain `let` without `$state`.
- **Effect loop:** writing state the effect reads → use `$derived`.
- **Shared cart between visitors:** module-level state during server rendering.
- **`window is not defined`:** access in `$effect` or `onMount`.
- **Old tutorial syntax:** `export let`, `on:click`, `<slot>` → convert to runes.
