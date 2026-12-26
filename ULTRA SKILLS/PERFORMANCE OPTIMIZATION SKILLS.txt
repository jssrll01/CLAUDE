# PERFORMANCE OPTIMIZATION SKILLS

## Purpose
Make web apps load fast, respond fast and stay visually stable on a mid-range Android phone over mobile data. A task is done only when a before and after measurement shows the change.

## Scope & Triggers
- **Use when:** slow page load, laggy taps or typing, layout jumping, large bundle, slow lists, poor Lighthouse or PageSpeed score, pre-launch speed check.
- **Do NOT use when:** the problem is a crash or wrong output (DEBUGGING), service worker setup (SEO PWA CODE QUALITY), or animation design (MOTION files).

## 1. Non-Negotiable Guardrails
- Measure first, change one thing, measure again. Never claim "faster" without numbers the user reported.
- Never trade away security, accessibility or correct data for speed.
- Never cache private or per-user responses in a shared cache.
- Do not add a library to fix performance before checking what can be removed.
- Do not optimize what is not measured as slow.

## 2. Core Web Vitals
Judged at the 75th percentile of real visits.

| Metric | What it measures | Good | Poor |
|---|---|---|---|
| LCP | When the largest visible content appears | 2.5 s or less | over 4.0 s |
| INP | Delay between an interaction and the next paint | 200 ms or less | over 500 ms |
| CLS | Unexpected layout movement | 0.1 or less | over 0.25 |

- **Field data** (real users) decides pass or fail. **Lab data** (Lighthouse) is for finding causes.
- Lighthouse cannot measure real INP. Use Total Blocking Time as a lab hint only.
- Useful supporting metrics: TTFB (server response) and FCP (first paint).

## 3. Standard Workflow
1. Ask which page is slow, on what device and network, and what the user sees.
2. Get a baseline: PageSpeed Insights on the live URL, and the build output sizes.
3. Name the worst metric and its biggest cause.
4. Fix that one cause.
5. Run the build, deploy, measure again.
6. Report before and after. Stop when budgets are met.

Read-only snapshot after a build:

```sh
npm run build
du -sh dist
find dist -type f \( -name '*.js' -o -name '*.css' \) -exec du -k {} + | sort -rn | head -n 10
find dist public -type f \( -name '*.png' -o -name '*.jpg' \) -size +200k 2>/dev/null
```

## 4. Speed Budgets (starting defaults, adjust per project)
- Initial JavaScript: 170 KB gzipped or less.
- Initial CSS: 50 KB gzipped or less.
- Hero image: 150 KB or less. Other images: 100 KB or less.
- Fonts: 2 families or fewer, 4 files or fewer.
- Third-party scripts: each one needs a written reason.
- A budget break is a failed check, not a warning to ignore.

## 5. Fixing LCP
Find the LCP element first (PageSpeed Insights names it). Then split the time into server response, resource discovery, download and render.

- **Slow server:** cache HTML at the CDN when public, remove request waterfalls, watch free-tier cold starts.
- **Late discovery:** put the hero image in the HTML, not in CSS backgrounds or client-only rendering.
- **Priority:** never lazy load the LCP image.

```html
<img src="/hero-800.webp"
     srcset="/hero-480.webp 480w, /hero-800.webp 800w, /hero-1200.webp 1200w"
     sizes="100vw" width="800" height="450"
     fetchpriority="high" alt="Describe the image">
```

- **Render blocking:** add `defer` or `type="module"` to scripts. Load only needed CSS.
- **Client-rendered pages:** show real static content in the HTML, or pre-render public pages.

## 6. Fixing INP
Long tasks on the main thread block taps.

- Give instant feedback (pressed state, spinner), then do the work.
- Break long loops and yield between chunks:

```js
async function processInChunks(items, handle, size = 50) {
  for (let i = 0; i < items.length; i += size) {
    items.slice(i, i + size).forEach(handle);
    await new Promise((r) => setTimeout(r, 0));
  }
}
```

- Debounce search input (about 300 ms) and cancel stale requests with `AbortController`.
- Use `useTransition` or `useDeferredValue` in React for heavy updates.
- Move heavy parsing or calculation to a Web Worker.
- Use `{ passive: true }` on scroll and touch listeners.

## 7. Fixing CLS
- Set `width` and `height` or `aspect-ratio` on all images, video and iframes.
- Reserve space for banners, ads and late data. Skeletons must match the final size.
- Never insert content above what the user is reading.
- Use `font-display: swap` with a similar fallback font.
- Animate `transform` and `opacity`, not `top`, `left`, `width` or `height`.

## 8. Bundle Size
- Split by route first:

```tsx
import { lazy, Suspense } from "react";
const Admin = lazy(() => import("./pages/Admin"));

export function AdminRoute() {
  return (
    <Suspense fallback={<div aria-busy="true">Loading</div>}>
      <Admin />
    </Suspense>
  );
}
```

- Load charts, editors, maps and PDF tools only when opened: `const mod = await import("./chart");`
- Import single functions and icons, not whole libraries.
- Replace heavy date or utility libraries with `Intl` and native methods.
- Check for duplicates with `npm ls <package>`.
- Source maps: keep off in mobile builds to save memory.

## 9. Lazy Loading
- Below the fold: `<img loading="lazy" decoding="async" ...>` and `<iframe loading="lazy">`.
- Use `IntersectionObserver` for infinite lists and heavy widgets.
- Replace video embeds with a poster and load the player on tap.
- Do not lazy load anything visible on first screen.

## 10. Images and Fonts
- Use WebP or AVIF for photos, SVG for icons and logos.
- Resize to the largest size shown (times 2 for sharp screens), never ship camera originals.
- Self-host fonts as WOFF2 and load only used weights.

## 11. Data and Network
- Paginate lists. Never fetch a whole table.
- Select only needed columns.
- Run independent requests together with `Promise.all`.
- Hashed assets: `Cache-Control: public, max-age=31536000, immutable`.
- HTML: `Cache-Control: no-cache` so new releases are picked up.
- Lists over about 200 rows: virtualize or paginate.

## 12. Real-User Measurement
```js
import { onCLS, onINP, onLCP } from "web-vitals";

function report(metric) {
  const body = JSON.stringify({ name: metric.name, value: metric.value, path: location.pathname });
  navigator.sendBeacon("/api/vitals", body);
}
onCLS(report);
onINP(report);
onLCP(report);
```
Send no names, emails or query strings. Build the endpoint with a size limit and rate limit.

## 13. Lesson: reading a slow page
A shop page has LCP 5.2 s. The LCP element is a 1.8 MB product photo loaded by JavaScript after an API call.
1. Weight: resize to 800 px WebP. Large saving in download time.
2. Discovery: render the image tag as soon as possible and set `fetchpriority="high"`.
3. Waterfall: stop waiting for the user profile request before fetching products.
Measure after each step so you know which one mattered.

## 14. Verification Checklist
- [ ] Baseline and after numbers recorded.
- [ ] LCP image not lazy loaded and has width and height.
- [ ] No image over budget.
- [ ] Heavy routes and tools split.
- [ ] No layout jump while loading on a 360 px screen.
- [ ] Build passes and features still work.

## Gotchas
- **Dev server testing:** dev builds are slow by design. Test the production build.
- **One Lighthouse run:** scores vary. Run three times and use the middle one.
- **Lazy hero:** `loading="lazy"` on the main image delays LCP.
- **Memoize everything:** adds complexity without gain. Profile first.
- **Perfect score chasing:** users feel the metrics, not the badge.
- **Acode memory:** do not run Lighthouse or headless Chrome in Alpine on the phone. Use PageSpeed Insights or GitHub Actions.
