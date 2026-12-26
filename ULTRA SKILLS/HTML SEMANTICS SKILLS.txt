# HTML SEMANTICS SKILLS
Checked: 2026-12-26. Verify support for newer elements and attributes before relying on them.

## Purpose
Produce documents whose structure carries meaning: the right element for each job, navigable landmarks, a sensible heading outline, accessible forms and complete metadata. A verified result works with keyboard only and reads correctly in a screen reader.

## Scope & Triggers
- **Use when:** writing or reviewing markup, JSX output, forms, tables, navigation, dialogs, SEO structure.
- **Do NOT use when:** visual styling (CSS ARCHITECTURE, TAILWIND), search ranking strategy (SEO PWA CODE QUALITY).

## 1. Non-Negotiable Guardrails
- Actions use `<button>`. Navigation uses `<a href>`. Never a clickable `div`.
- One `<h1>` per page view; heading levels are not skipped to get a size.
- Every form control has a programmatic label. A placeholder is not a label.
- Every `img` has `alt` (empty `alt=""` when decorative), plus `width` and `height`.
- Never remove focus outlines without a visible replacement.
- Never use positive `tabindex`.
- Native element first; ARIA only when no native element does the job.

## 2. Standard Workflow
1. List the content and actions in reading order, without styling.
2. Mark the landmarks.
3. Build the heading outline.
4. Choose elements for each block (table below).
5. Add labels, names and states.
6. Tab through the page; then check at 200% zoom and 320px width.

## 3. Document Skeleton
```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Orders - Shop name</title>
  <meta name="description" content="Track and manage your orders.">
  <meta name="theme-color" content="#ffffff">
  <link rel="canonical" href="https://example.com/orders">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta property="og:title" content="Orders - Shop name">
  <meta property="og:image" content="https://example.com/og.png">
  <link rel="stylesheet" href="/styles.css">
  <script type="module" src="/main.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header>
    <a href="/">Shop name</a>
    <nav aria-label="Primary">
      <ul>
        <li><a href="/orders" aria-current="page">Orders</a></li>
        <li><a href="/account">Account</a></li>
      </ul>
    </nav>
  </header>
  <main id="main" tabindex="-1">
    <h1>Your orders</h1>
  </main>
  <footer><small>Shop name</small></footer>
</body>
</html>
```
- Never set `maximum-scale=1` or `user-scalable=no`.

## 4. Landmarks and Sectioning
| Element | Meaning |
|---|---|
| `header` | introductory content of the page or a section |
| `nav` | major navigation blocks; label them when there is more than one |
| `main` | the unique content; exactly one visible |
| `article` | self-contained item: post, product card, comment |
| `section` | themed group that has a heading |
| `aside` | related but separable content |
| `footer` | closing info for page or section |
| `search` | the search or filtering area |
| `div` / `span` | no meaning; styling hooks only |

## 5. Choosing Elements
| Need | Use |
|---|---|
| list of similar items | `ul` / `ol` with `li` |
| name and value pairs | `dl`, `dt`, `dd` |
| rows and columns of data | `table` |
| expandable detail | `details` + `summary` (same `name` for an exclusive group) |
| modal | `dialog` opened with `showModal()` |
| menu, popover, teaser | `popover` attribute with `popovertarget` |
| progress of a task | `progress` |
| a measured value | `meter` |
| image with caption | `figure` + `figcaption` |
| date or time | `time datetime="2026-12-26"` |
| computed form result | `output` |
| importance / emphasis | `strong` / `em` |

## 6. Forms
```html
<form action="/signup" method="post" novalidate>
  <fieldset>
    <legend>Create account</legend>
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="email"
           required aria-describedby="email-error">
    <p id="email-error" role="alert"></p>

    <label for="password">Password</label>
    <input id="password" name="password" type="password"
           autocomplete="new-password" minlength="10" required
           aria-describedby="password-help">
    <p id="password-help">At least 10 characters.</p>
  </fieldset>
  <button type="submit">Create account</button>
</form>
```
- Set `type` on every button; the default inside a form is `submit`.
- Pick `type`, `inputmode` and `autocomplete` so phones show the right keyboard: `type="tel"`, `inputmode="decimal"`, `autocomplete="one-time-code"`.
- Mark invalid fields with `aria-invalid="true"`, focus the first one, keep what was typed.
- Never block paste in password or code fields.
- Project rule from CORE SKILLS applies: custom controls replace native system chrome. A custom control must keep label, keyboard support, focus handling and state announcements. Build on a tested primitive (Radix, React Aria, Headless UI) instead of hand-rolling.

## 7. Tables
```html
<table>
  <caption>Sales this week</caption>
  <thead><tr><th scope="col">Day</th><th scope="col">Orders</th></tr></thead>
  <tbody><tr><th scope="row">Monday</th><td>12</td></tr></tbody>
</table>
```
- On phones, wrap in a focusable scroll region: `<div role="region" aria-label="Sales" tabindex="0">`.
- Never use tables for layout.

## 8. Images, Media and Loading
```html
<img src="/hero-800.webp"
     srcset="/hero-480.webp 480w, /hero-800.webp 800w, /hero-1600.webp 1600w"
     sizes="(max-width: 600px) 100vw, 800px"
     width="800" height="500" alt="Vendor packing an order"
     fetchpriority="high">
```
- Lazy load below the fold (`loading="lazy"`); never lazy load the main hero image.
- Use `picture` for art direction or format fallback.
- Video needs controls, captions (`track kind="captions"`), `playsinline`; autoplay only when muted.

## 9. ARIA and Accessible Names
- Icon-only button: `<button type="button" aria-label="Delete order"><svg aria-hidden="true" focusable="false">...</svg></button>`.
- Toggle state: `aria-pressed`. Disclosure state: `aria-expanded` plus `aria-controls`.
- Status messages: `role="status"` (polite) and `role="alert"` (urgent). The region must exist before the text changes.
- Hide from everyone with `hidden`; hide visually only with an `.sr-only` class; disable a whole background region with `inert`.
- Do not put `aria-hidden` on anything focusable.

## 10. Keyboard and Focus
- Everything clickable is reachable and operable with Tab, Enter and Space.
- Dialogs: focus moves in, Escape closes, focus returns to the opener.
- Single-page route change: update `document.title` and move focus to the new heading.

## 11. Structured Data
- Add JSON-LD only for content that is truly on the page. Never invent ratings or reviews.
```html
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"Organization","name":"Shop name","url":"https://example.com"}
</script>
```

## 12. Verification Checklist
- [ ] One `h1`, logical outline, one `main`.
- [ ] Tab order matches visual order; focus is always visible.
- [ ] All controls have names; all images have correct `alt`.
- [ ] No nested interactive elements (no button inside a link).
- [ ] Ids are unique.
- [ ] Page is usable at 320px and at 200% zoom.

## Gotchas
- **Div soup:** generic wrappers everywhere → keep wrappers only where CSS needs them.
- **Fake button:** `<a href="#">` for an action → use `button`.
- **Silent errors:** message appears but is not announced → use a live region or move focus.
- **Layout shift:** images without dimensions → always set `width` and `height`.
- **Card link trap:** whole card wrapped in `a` with buttons inside → make the title the link and stretch it with CSS.
