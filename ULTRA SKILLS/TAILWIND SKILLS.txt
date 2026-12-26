# TAILWIND SKILLS
Checked: 2026-12-26. Current line is Tailwind CSS v4 (4.3.x). Check `npm ls tailwindcss` before writing config.

## Purpose
Use Tailwind consistently: CSS-first theme tokens, readable class lists, reusable variants and no purged or conflicting classes. A verified result builds cleanly and every value traces back to the theme.

## Scope & Triggers
- **Use when:** Tailwind projects, utility classes, theme setup, v3 to v4 migration, "class not applying".
- **Do NOT use when:** plain CSS or CSS Modules projects (CSS ARCHITECTURE), palette choice (COLOR PALETTE).

## 1. Non-Negotiable Guardrails
- Detect the major version first. v3 and v4 configuration differ completely.
- Never build class names by string concatenation (`text-${color}-600`). The scanner cannot see them.
- Do not mix `@tailwind base;` (v3) with `@import "tailwindcss";` (v4).
- Arbitrary values (`w-[437px]`) are exceptions, not a system. Repeated ones become tokens.
- Extract components before extracting CSS classes.

## 2. Standard Workflow
1. Read `package.json` and the main CSS file.
2. Define theme tokens.
3. Build primitives (Button, Input, Card, Badge) with variants.
4. Compose screens from primitives.
5. Run the production build and inspect both themes at 320px and desktop.

## 3. v4 Setup With Vite
```sh
npm install tailwindcss @tailwindcss/vite
```
```js
// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({ plugins: [react(), tailwindcss()] });
```
```css
/* src/index.css */
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@theme {
  --color-bg: #ffffff;
  --color-surface: #ffffff;
  --color-ink: #0f172a;
  --color-muted: #64748b;
  --color-line: #e2e8f0;
  --color-accent: #2563eb;
  --color-on-accent: #ffffff;
  --font-sans: "Inter Variable", ui-sans-serif, system-ui, sans-serif;
  --radius-card: 0.875rem;
  --shadow-card: 0 1px 2px rgb(15 23 42 / 0.08);
  --breakpoint-xs: 22.5rem;
}

@layer base {
  [data-theme="dark"] {
    --color-bg: #0b1120;
    --color-surface: #111a2e;
    --color-ink: #e2e8f0;
    --color-muted: #94a3b8;
    --color-line: #24324d;
    --color-accent: #60a5fa;
    --color-on-accent: #0b1120;
  }
}
```
- Each `--color-*` creates `bg-*`, `text-*`, `border-*` and friends.
- Because the dark block overrides the variables, `bg-surface text-ink` themes itself; `dark:` is needed only for exceptions.
- Use `@theme inline` when a token references another runtime variable.
- PostCSS projects (Next.js) use `@tailwindcss/postcss` instead of the Vite plugin.
- v4 needs Safari 16.4+, Chrome 111+, Firefox 128+. For older targets stay on v3.

## 4. v3 to v4 Changes That Break UI
| v3 | v4 |
|---|---|
| `tailwind.config.js` theme | `@theme` in CSS |
| `bg-gradient-to-r` | `bg-linear-to-r` |
| `shadow-sm` / `shadow` | `shadow-xs` / `shadow-sm` |
| `rounded-sm` / `rounded` | `rounded-xs` / `rounded-sm` |
| `outline-none` | `outline-hidden` |
| `ring` (3px) | `ring-3` |
| `flex-shrink-0` | `shrink-0` |
| `bg-opacity-50` | `bg-black/50` |
| `!flex` | `flex!` |
| `bg-[--brand]` | `bg-(--brand)` |
| `@layer utilities` custom class | `@utility name { ... }` |

Run `npx @tailwindcss/upgrade` on a clean branch, then review the diff.

## 5. Class Order Convention
Layout → position → size → spacing → typography → color → border → effects → state → responsive.
```html
<div class="flex items-center gap-3 p-4 text-sm text-ink rounded-card border border-line hover:bg-accent/5 md:p-6">
```
Install `prettier-plugin-tailwindcss` to sort automatically.

## 6. Reusable Variants
```sh
npm install class-variance-authority clsx tailwind-merge
```
```js
// src/lib/cn.js
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs) => twMerge(clsx(inputs));
```
```jsx
import { cva } from "class-variance-authority";
import { cn } from "../lib/cn.js";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      intent: {
        primary: "bg-accent text-on-accent hover:bg-accent/90",
        secondary: "border border-line bg-surface text-ink hover:bg-line/40",
        ghost: "text-ink hover:bg-line/40",
      },
      size: { sm: "h-9 px-3 text-sm", md: "h-11 px-4", lg: "h-12 px-6 text-lg" },
    },
    defaultVariants: { intent: "secondary", size: "md" },
  }
);

export function Button({ intent, size, className, type = "button", ...props }) {
  return <button type={type} className={cn(button({ intent, size }), className)} {...props} />;
}
```
- Custom theme names that tailwind-merge cannot classify (custom shadows, font sizes) need `extendTailwindMerge`.

## 7. Dynamic Values
```jsx
const tone = { paid: "bg-emerald-100 text-emerald-800", due: "bg-amber-100 text-amber-800" };
<span className={tone[status]}>{status}</span>

<div className="w-(--progress) h-2 bg-accent" style={{ "--progress": `${percent}%` }} />
```
- Force classes that exist only in data: `@source inline("col-span-{1,2,3,4}");`
- Scan an external package: `@source "../node_modules/my-ui/dist";`

## 8. Advanced Techniques
- `group`, `group-hover:`, `peer`, `peer-invalid:` for relationships.
- `has-checked:`, `not-first:`, `aria-expanded:`, `data-[state=open]:`.
- Container queries are built in: `@container` on the parent, `@md:flex-row` on the child.
- `motion-safe:` and `motion-reduce:` for movement.
- `supports-backdrop-filter:`, `pointer-coarse:`, `starting:`, `open:`.
- `size-10`, `min-h-dvh`, `text-balance`, `text-pretty`, `field-sizing-content`.
- In Vue, Svelte or CSS Modules blocks use `@reference "../index.css";` before `@apply`.
- Custom utility that works with variants:
```css
@utility safe-bottom { padding-bottom: max(1rem, env(safe-area-inset-bottom)); }
```

## 9. Readability Rules
- A class list over about 15 utilities that repeats becomes a component.
- Use `cn()` for conditions, never nested ternaries inside template strings.
- Keep `@apply` for third-party markup and prose content only.

## 10. Phone and Alpine Notes
- v4 uses native binaries. If install fails on musl arm64, check the exact missing `@tailwindcss/oxide-*` or `lightningcss-*` package name in the error, then reinstall with a clean `node_modules`.
- Do not fall back to the CDN build for production.

## 11. Verification Checklist
- [ ] `npm run build` passes.
- [ ] No interpolated class names: `grep -rnE '(bg|text|border|col-span)-\$\{' src`
- [ ] Both themes readable; focus visible.
- [ ] Touch targets at least 44px on primary actions.

## Gotchas
- **Works in dev, missing in prod:** dynamic class → lookup map or `@source inline`.
- **Override ignored:** two conflicting utilities → `tailwind-merge`; class string order alone does not decide.
- **Unknown utility after upgrade:** v3 name → use the table above.
- **Generic AI look:** default indigo gradients and `rounded-2xl` everywhere → apply the project tokens and the ANTI AI SLOP files.
