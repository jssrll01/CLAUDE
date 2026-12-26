# BLOG AND CMS SKILLS
Checked: 2026-12-26.

## Purpose
Let authors write, preview and publish safely, with stable URLs, drafts, scheduling and feeds. A verified result never exposes drafts or runs injected script.

## Scope & Triggers
- **Use when:** blogs, news, docs sites, content editors, headless CMS.
- **Do NOT use when:** static content collections only (ASTRO covers the framework side).

## 1. Non-Negotiable Guardrails
- Drafts are filtered on the server, including feeds, sitemap, search and API.
- Sanitize HTML from editors and Markdown.
- A published URL does not change without a redirect.
- Only authorized roles publish.
- Respect copyright; record image sources.

## 2. Choose
| Option | Fits |
|---|---|
| Markdown in the repo | developer author, free hosting |
| Git-based CMS | non-developer editing files |
| Headless CMS (hosted or self-hosted) | teams, roles, media |
| Custom editor on a database | content is part of an app |
| WordPress | owner already uses it |

## 3. Schema
```sql
create table posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  excerpt text not null default '',
  body_md text not null default '',
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  publish_at timestamptz,
  author_id uuid not null,
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create table slug_redirects (
  old_slug text primary key,
  post_id uuid not null references posts(id) on delete cascade
);
-- public list
select slug, title, excerpt, publish_at from posts
where status in ('published','scheduled') and publish_at <= now()
order by publish_at desc limit 10;
```

## 4. Slugs
```js
export function slugify(title) {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "post";
}
```
Add `-2`, `-3` on collision. After publishing, keep the old one in `slug_redirects` and send 301.

## 5. Rendering Safely
```js
import { marked } from "marked";
import DOMPurify from "isomorphic-dompurify";
export const render = (md) => DOMPurify.sanitize(marked.parse(md));
```
Sanitize on output; restrict iframes to an allowlist.

## 6. Editor
Autosave drafts, unsaved-change warning, preview matching the live template, version history, optimistic locking, image upload with required alt text, clear Publish and Unpublish.

## 7. Scheduling
Query by `publish_at <= now()` or run a job that rebuilds static sites. Show the time in Manila time.

## 8. Feeds and SEO
```js
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));

export function rss(site, posts) {
  const items = posts.map((p) => `<item><title>${esc(p.title)}</title><link>${esc(`${site}/blog/${p.slug}`)}</link><guid>${esc(`${site}/blog/${p.slug}`)}</guid><pubDate>${new Date(p.publish_at).toUTCString()}</pubDate><description>${esc(p.excerpt)}</description></item>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Blog</title><link>${esc(site)}</link><description>Latest posts</description>${items}</channel></rss>`;
}
```
Also sitemap, canonical, social image, `Article` structured data, reading-friendly layout (about 65 characters per line).

## 9. Comments
Prefer none or a moderated service; rate limit, escape, report button.

## 10. Backup
Export content and media regularly; test restoring.

## 11. Verification Checklist
- [ ] Draft URL returns 404 to visitors.
- [ ] Script in post body does not run.
- [ ] Old slug redirects.
- [ ] Feed validates and excludes drafts.

## Gotchas
- **Scheduled post never appears on static site:** no rebuild trigger.
- **Lost writing:** no autosave.
- **Huge images:** resize on upload.
- **Duplicate slugs from same titles:** unique constraint and suffix.
