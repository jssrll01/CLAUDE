# CSS ARCHITECTURE SKILLS
Checked: 2026-12-26. Verify browser support for newer features against the project's targets.

## Purpose
Keep styles predictable as a project grows: a clear layer order, consistent naming, design tokens as variables and low specificity. A verified result has no `!important` fights, no style leaks and themes switch from one place.

## Scope & Triggers
- **Use when:** plain CSS or CSS Modules, theming, "my style is not applying", refactoring stylesheets, responsive component styling.
- **Do NOT use when:** utility-class conventions (TAILWIND), choosing colors (COLOR PALETTE), page composition (LAYOUT), animation design (MOTION files).

## 1. Non-Negotiable Guardrails
- Declare layer order once, before any other rules.
- No ID selectors for styling. Keep specificity at one class where possible.
- No `!important` except inside a utilities layer or to override third-party inline styles.
- Components never set their own outer margin; the parent layout owns spacing.
- Every raw color, radius, shadow, spacing step and z-index comes from a token.
- One styling system per component.

## 2. Standard Workflow
1. Define tokens.
2. Declare layers.
3. Write reset and base element styles.
4. Build layout primitives.
5. Build components with variants.
6. Add utilities only for true one-offs.
7. Check 320px, 768px, 1280px, dark mode, keyboard focus, reduced motion.

## 3. Cascade Layers
```css
@layer reset, tokens, base, layout, components, utilities;
```
- Later layers beat earlier layers regardless of specificity.
- Unlayered styles beat all layered styles; wrap everything you own.
- `!important` reverses layer order.
- Third-party CSS goes in a low layer: `@import url("vendor.css") layer(vendor);` and list `vendor` early.

## 4. Tokens
```css
@layer tokens {
  :root {
    --blue-600: #2563eb;
    --slate-900: #0f172a;
    --slate-500: #64748b;
    --slate-200: #e2e8f0;
    --white: #ffffff;

    --color-bg: var(--white);
    --color-surface: var(--white);
    --color-text: var(--slate-900);
    --color-muted: var(--slate-500);
    --color-border: var(--slate-200);
    --color-accent: var(--blue-600);
    --color-on-accent: var(--white);

    --space-1: 0.25rem;
    --space-2: 0.5rem;
    --space-3: 0.75rem;
    --space-4: 1rem;
    --space-6: 1.5rem;
    --space-8: 2rem;
    --space-12: 3rem;

    --radius-sm: 0.375rem;
    --radius-md: 0.75rem;
    --shadow-1: 0 1px 2px rgb(15 23 42 / 0.08);
    --z-header: 10;
    --z-overlay: 40;
    --z-toast: 50;

    --step-0: clamp(1rem, 0.96rem + 0.2vw, 1.125rem);
    --step-3: clamp(1.6rem, 1.3rem + 1.4vw, 2.5rem);
  }
  :root[data-theme="dark"] {
    --color-bg: #0b1120;
    --color-surface: #111a2e;
    --color-text: #e2e8f0;
    --color-muted: #94a3b8;
    --color-border: #24324d;
    --color-accent: #60a5fa;
    --color-on-accent: #0b1120;
    color-scheme: dark;
  }
}
```
- Two tiers: primitive (`--blue-600`) and semantic (`--color-accent`). Components use semantic only.
- `color-mix(in oklab, var(--color-accent) 12%, transparent)` derives tints.
- `oklch()` gives perceptually even scales. `light-dark()` works with `color-scheme` where supported.

## 5. Reset and Base
```css
@layer reset {
  *, *::before, *::after { box-sizing: border-box; }
  body, h1, h2, h3, p, figure { margin: 0; }
  img, svg, video { display: block; max-width: 100%; height: auto; }
  input, button, textarea, select { font: inherit; color: inherit; }
}
@layer base {
  body { background: var(--color-bg); color: var(--color-text); font-size: var(--step-0); line-height: 1.6; }
  h1, h2, h3 { line-height: 1.15; text-wrap: balance; }
  p { text-wrap: pretty; max-width: 65ch; }
  :focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
  }
}
```

## 6. Layout Primitives
```css
@layer layout {
  .stack { display: flex; flex-direction: column; gap: var(--gap, var(--space-4)); }
  .cluster { display: flex; flex-wrap: wrap; gap: var(--gap, var(--space-3)); align-items: center; }
  .auto-grid { display: grid; gap: var(--gap, var(--space-4)); grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--min, 16rem)), 1fr)); }
  .container { width: min(100% - 2rem, 72rem); margin-inline: auto; }
  .page { min-height: 100dvh; display: grid; grid-template-rows: auto 1fr auto; }
}
```

## 7. Naming
- Plain CSS: BEM-lite. `.card`, `.card__title`, `.card--featured`. State: `.is-open` or `[data-state="open"]` or ARIA (`[aria-expanded="true"]`).
- CSS Modules: short camelCase (`.card`, `.title`, `.featured`); file sits beside the component.
- Name by role, not look: `.button--danger`, not `.button--red`.
- Prefix JS hooks `data-` and never style them unless they mean state.

## 8. Component Pattern
```css
@layer components {
  .button {
    --btn-bg: var(--color-surface);
    --btn-fg: var(--color-text);
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 2.75rem; padding-inline: var(--space-4);
    border: 1px solid var(--color-border); border-radius: var(--radius-sm);
    background: var(--btn-bg); color: var(--btn-fg);
    cursor: pointer;
    &:hover { filter: brightness(0.96); }
    &:active { transform: translateY(1px); }
    &:disabled { opacity: 0.55; cursor: not-allowed; }
  }
  .button--primary { --btn-bg: var(--color-accent); --btn-fg: var(--color-on-accent); border-color: transparent; }
}
```
- Variants change local variables, not repeat declarations.
- Native nesting: keep two levels at most.

## 9. Specificity Control
- Order of weight: inline, ID, class/attribute/pseudo-class, element.
- `:where()` adds zero specificity: ideal for defaults.
- `:is()` and `:has()` take the weight of their strongest argument.
- `@scope (.card) to (.card__slot) { img { border-radius: 0; } }` limits reach without long chains.

## 10. Modern Responsive Tools
```css
.card-list { container: cards / inline-size; }
@container cards (min-width: 36rem) {
  .card { grid-template-columns: 10rem 1fr; }
}
.field:has(input:user-invalid) label { color: #b91c1c; }
```
- Container queries for components, media queries for page layout and user preferences.
- `subgrid` aligns nested card rows.
- `dvh`/`svh` instead of `100vh` on phones; add `env(safe-area-inset-bottom)` to fixed bars.
- Logical properties (`margin-inline`, `padding-block`).
- Enter/exit effects: `@starting-style` with `transition-behavior: allow-discrete`.
- View transitions and anchor positioning: progressive enhancement behind `@supports`.

## 11. Organization
```text
src/styles/index.css      layer order + imports
src/styles/tokens.css
src/styles/base.css
src/styles/layout.css
src/components/Button/Button.module.css
```

## 12. Verification Checklist
- [ ] `grep -rn "!important" src` shows only justified hits.
- [ ] `grep -rnE "#[0-9a-fA-F]{3,8}" src/components` shows no stray colors.
- [ ] No horizontal scroll at 320px.
- [ ] Dark mode has no leftover light surfaces.
- [ ] Focus and reduced motion work.

## Gotchas
- **z-index war:** a new stacking context (`transform`, `opacity`, `filter`) traps children → move overlays to the top layer (`dialog`, popover) or a portal.
- **Flex overflow:** long text pushes layout → `min-width: 0` on the flex child.
- **Grid blowout:** `1fr` grows with content → `minmax(0, 1fr)`.
- **Sticky not sticking:** an ancestor has `overflow: hidden` → use `overflow: clip` or remove it.
- **iOS input zoom:** font under 16px → keep inputs at 1rem or more.
