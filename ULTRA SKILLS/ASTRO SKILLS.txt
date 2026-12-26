# ASTRO SKILLS
Checked: 2026-12-26. Current major is Astro 7 (Vite 8, Rust compiler). Check the installed major and required Node version.

## Purpose
Ship fast content sites: HTML first, JavaScript only for interactive islands, typed content collections and solid SEO. A verified result builds statically (or with a chosen adapter) and sends minimal client JavaScript.

## Scope & Triggers
- **Use when:** landing pages, blogs, documentation, portfolios, catalogs, marketing sites.
- **Do NOT use when:** highly interactive dashboards (React with VITE, or NEXTJS, SVELTE, VUE).

## 1. Non-Negotiable Guardrails
- Static by default. Add hydration only where a user interacts.
- Never put secrets in frontmatter output or in `PUBLIC_` variables.
- Validate collection frontmatter with a schema.
- Close every tag and nest validly; the Astro 7 compiler errors on unclosed tags.
- Endpoints authorize and validate like any server.

## 2. Setup and Structure
```sh
npm create astro@latest
npx astro add react sitemap
```
```text
src/pages/            routes
src/layouts/
src/components/
src/content/blog/     markdown entries
src/content.config.ts
src/assets/           optimized images
public/
astro.config.mjs
```

## 3. Component Anatomy
```astro
---
import Layout from "../layouts/Base.astro";
interface Props { title: string }
const { title } = Astro.props;
---
<Layout title={title}>
  <h1>{title}</h1>
  <slot />
</Layout>

<style>
  h1 { text-wrap: balance; }
</style>
```
- Frontmatter runs at build or request time, never in the browser.
- Styles are scoped by default.

## 4. Base Layout
```astro
---
const { title, description = "Default description" } = Astro.props;
const canonical = new URL(Astro.url.pathname, Astro.site);
---
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={canonical} />
    <meta property="og:title" content={title} />
  </head>
  <body>
    <a href="#main">Skip to content</a>
    <main id="main"><slot /></main>
  </body>
</html>
```
Set `site` in `astro.config.mjs` or `Astro.site` is undefined.

## 5. Islands
| Directive | Hydrates | Use for |
|---|---|---|
| none | never | static output |
| `client:load` | immediately | critical controls above the fold |
| `client:idle` | when idle | secondary widgets |
| `client:visible` | when in view | carousels, charts |
| `client:media="(max-width: 48rem)"` | on match | mobile menu |
| `client:only="react"` | browser only | code that needs `window` |
| `server:defer` | server renders later | personalized fragments |

- Props to islands must be serializable.
- Share state between islands with `nanostores`.
- Simple behavior needs no framework:
```astro
<button type="button" id="menu" aria-expanded="false">Menu</button>
<script>
  const button = document.querySelector("#menu");
  button?.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!open));
  });
</script>
```

## 6. Content Collections
```ts
// src/content.config.ts
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: ({ image }) => z.object({
    title: z.string().max(80),
    description: z.string().max(160),
    pubDate: z.coerce.date(),
    draft: z.boolean().default(false),
    cover: image().optional(),
  }),
});

export const collections = { blog };
```
```astro
---
// src/pages/blog/[...slug].astro
import { getCollection, render } from "astro:content";

export async function getStaticPaths() {
  const posts = await getCollection("blog", ({ data }) => !data.draft);
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}
const { post } = Astro.props;
const { Content } = await render(post);
---
<article>
  <h1>{post.data.title}</h1>
  <Content />
</article>
```

## 7. Images, Fonts, Transitions
```astro
---
import { Image } from "astro:assets";
import hero from "../assets/hero.jpg";
---
<Image src={hero} alt="Shop front" widths={[480, 960]} sizes="(max-width: 600px) 100vw, 960px" loading="eager" />
```
- `<ClientRouter />` from `astro:transitions` for animated navigation; re-run scripts on `astro:page-load`.
- Self-host fonts; limit weights.

## 8. Server Features
- `export const prerender = false` for on-demand pages; needs an adapter (`node`, `vercel`, `netlify`, `cloudflare`).
```ts
// src/pages/api/contact.ts
export const prerender = false;
export async function POST({ request }) {
  const data = await request.formData();
  const email = String(data.get("email") ?? "").trim();
  if (!email.includes("@")) return new Response("Invalid email", { status: 400 });
  return Response.json({ ok: true });
}
```
- Astro Actions give typed, validated form handlers.
- Add rate limiting and spam protection to public forms.

## 9. Upgrading to 7
- Vite 8 underneath; check Vite plugins.
- Markdown uses Sätteri by default; to keep remark/rehype plugins install `@astrojs/markdown-remark` and configure the `unified()` processor.
- `compressHTML` defaults to `'jsx'`; add `{" "}` where inline spacing vanishes.
- `src/fetch.ts` is reserved.
- `@astrojs/db` is removed.
- Remove experimental flags that became stable. Run `npx @astrojs/upgrade` on a branch.

## 10. Deployment
- Static output is `dist/`; works on any static host.
- Subpath hosting needs `base`.
- Add `@astrojs/sitemap`, `robots.txt`, `404.astro`.

## 11. Verification Checklist
- [ ] `npx astro check` and `npm run build` pass.
- [ ] Inspect which pages ship JavaScript.
- [ ] Images have `alt` and dimensions.
- [ ] Links respect `base`.
- [ ] Forms fail safely.

## Gotchas
- **Component not interactive:** missing `client:*`.
- **`window is not defined`:** move into `<script>` or use `client:only`.
- **Schema error on build:** fix frontmatter, do not loosen the schema blindly.
- **Script runs only once with ClientRouter:** listen for `astro:page-load`.
- **Old `entry.slug` / `entry.render()`:** use `entry.id` and `render(entry)`.
