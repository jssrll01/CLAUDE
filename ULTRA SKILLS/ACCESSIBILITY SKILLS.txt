# ACCESSIBILITY SKILLS
Checked: 2026-12-26. Target is WCAG 2.2 level AA. WCAG 3.0 is still a draft; do not certify against it.

## Purpose
Build interfaces that work by keyboard, touch, screen reader, zoom and reduced motion. A verified result passes an automated scan AND a manual keyboard and screen reader pass.

## Scope & Triggers
- **Use when:** building or reviewing any UI, custom control, dialog, menu, form, route change, toast, chart, or when the user says accessibility, a11y, WCAG, screen reader, keyboard or focus.
- **Do NOT use when:** choosing elements and document structure (HTML SEMANTICS owns that; load both), picking palettes (COLOR PALETTE).

## 1. Non-Negotiable Guardrails
- Every action is possible with a keyboard alone. No traps.
- Focus is always visible and never hidden behind sticky bars.
- Every control has an accessible name, a role and, when relevant, a state.
- Native element first. ARIA adds meaning only; it adds no keyboard behavior.
- Color is never the only signal (add text, icon or pattern).
- Never disable zoom. Never remove outlines without a replacement.
- An automated scan finds only part of the problems. Never claim "accessible" from a scan alone.
- Never claim a screen reader test passed unless the user ran it and reported it.

## 2. Standard Workflow
1. List every interaction on the screen and its keyboard equivalent.
2. Build with native elements and labels.
3. For custom widgets, follow the matching pattern below or use a tested primitive (React Aria, Radix, Headless UI).
4. Define focus movement: on open, close, delete, submit error, route change.
5. Add live announcements for changes that appear without focus moving.
6. Run lint and axe, then the manual pass in section 10.
7. Report: what was checked, by whom, what is still unverified.

## 3. WCAG 2.2 AA Numbers To Apply
| Topic | Requirement |
|---|---|
| Text contrast | 4.5:1; large text (24px, or 18.66px bold) 3:1 |
| UI parts, icons, focus indicator against neighbors | 3:1 |
| Pointer target (2.5.8) | at least 24x24 CSS px or enough spacing; aim 44x44 for main actions |
| Reflow | no two-way scrolling at 320px wide (data tables and maps excepted) |
| Text resize | usable at 200% |
| Text spacing override | line height 1.5, letter 0.12em, word 0.16em, paragraph 2em without loss |
| Flashing | never more than 3 per second |
| Focus not obscured (2.4.11) | focused item is not entirely covered |
| Dragging (2.5.7) | every drag has a click or tap alternative |
| Consistent help (3.2.6) | help appears in the same relative place |
| Redundant entry (3.3.7) | do not ask again for data already given in the process |
| Accessible authentication (3.3.8) | allow paste and password managers; no memory or puzzle test without an alternative |

## 4. Keyboard Contract
| Control | Keys |
|---|---|
| Button | Enter, Space |
| Link | Enter |
| Checkbox, switch | Space |
| Radio group, tabs, menu, listbox | one Tab stop; arrows move inside |
| Dialog | Tab cycles inside; Escape closes |
| Menu, popover, combobox | Escape closes and returns focus |
| Listbox, menu | Home and End jump; typing a letter jumps |
- Tab order follows DOM order. Fix the DOM, not `tabindex`.
- `tabindex="0"` makes something focusable; `tabindex="-1"` allows script focus only. Never positive values.
- Single-letter shortcuts must be remappable, disableable or active only on focus.

## 5. Focus Management
```css
:focus-visible { outline: 3px solid var(--focus, #1a5fd0); outline-offset: 2px; }
html { scroll-padding-top: 4rem; }            /* match sticky header height */
.sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px;
  overflow:hidden; clip-path:inset(50%); white-space:nowrap; border:0; }
.skip-link { position:absolute; left:-999px; }
.skip-link:focus { left:8px; top:8px; z-index:100; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration:.01ms !important;
    animation-iteration-count:1 !important; transition-duration:.01ms !important;
    scroll-behavior:auto !important; }
}
```
| Event | Move focus to |
|---|---|
| Dialog opens | first field, or the dialog heading; Cancel for destructive confirms |
| Dialog closes | the opener; if gone, a stable neighbor |
| Item deleted | next item, else previous, else the list heading |
| Submit fails | first invalid field or an error summary |
| Route change (SPA) | new page `h1` with `tabindex="-1"`, and update the title |
| Load more | first new item, or stay and announce the count |

## 6. Widget Patterns

### Modal dialog
```tsx
import { useEffect, useRef, type ReactNode } from 'react'

export function Dialog({ open, title, onClose, children }:
  { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog ref={ref} aria-labelledby="dlg-title" onClose={onClose}>
      <h2 id="dlg-title">{title}</h2>
      {children}
      <button type="button" onClick={onClose}>Close</button>
    </dialog>
  )
}
```
`showModal()` makes the page behind inert, handles Escape and restores focus in current browsers. Keep the component mounted so it can restore. Use `useId` if several dialogs can exist.

### Tabs (roving tabindex)
```tsx
import { useState, useRef, type KeyboardEvent } from 'react'

export function Tabs({ tabs }: { tabs: { id: string; label: string; body: string }[] }) {
  const [active, setActive] = useState(0)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  function onKey(e: KeyboardEvent) {
    const last = tabs.length - 1
    const next = e.key === 'ArrowRight' ? (active === last ? 0 : active + 1)
      : e.key === 'ArrowLeft' ? (active === 0 ? last : active - 1)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (next === null) return
    e.preventDefault()
    setActive(next)
    refs.current[next]?.focus()
  }
  return (
    <>
      <div role="tablist" aria-label="Sections" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button key={t.id} ref={el => { refs.current[i] = el }} type="button"
            role="tab" id={`tab-${t.id}`} aria-controls={`panel-${t.id}`}
            aria-selected={i === active} tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} tabIndex={0}
          aria-labelledby={`tab-${t.id}`} hidden={i !== active}>{t.body}</div>
      ))}
    </>
  )
}
```

### Disclosure
```html
<button type="button" aria-expanded="false" aria-controls="filters">Filters</button>
<div id="filters" hidden>...</div>
```
Toggle both `aria-expanded` and `hidden`. Site navigation is a list of links with disclosures, NOT `role="menu"`.

### Announcements
```ts
const live = document.querySelector<HTMLElement>('#live')!   // <div id="live" role="status" class="sr-only">
export function announce(message: string) {
  live.textContent = ''
  window.setTimeout(() => { live.textContent = message }, 50)
}
```
Use for: saved, copied, result counts, added to cart. Errors needing action use `role="alert"`. Toasts with buttons must not auto-dismiss.

### Form errors
```html
<div id="summary" role="alert" tabindex="-1">
  <h2>2 problems</h2>
  <ul><li><a href="#email">Enter an email address</a></li></ul>
</div>
<label for="email">Email</label>
<input id="email" type="email" autocomplete="email" aria-invalid="true" aria-describedby="email-err">
<p id="email-err">Enter an email address like name@example.com.</p>
```
Messages say how to fix. Required fields are marked in text, not color alone.

## 7. Content, Images, Charts, Media
- `alt` states the purpose. Decorative: `alt=""`. Linked image: describe the destination.
- Link text makes sense out of context; avoid "click here".
- Charts: text summary plus a data table; do not rely on hover.
- Video: captions; audio: transcript; no autoplay with sound.
- Set `lang` on the page and on passages in another language (Filipino is `fil`).

## 8. Mobile And Native
| Platform | Name | Role and state |
|---|---|---|
| Android XML | `contentDescription`, `labelFor` | `ViewCompat.setAccessibilityDelegate` |
| Compose | `Modifier.semantics { contentDescription = ... }` | `role`, `stateDescription`, `toggleable` |
| Flutter | `Semantics(label: ...)` | `button`, `checked`, `header` |
| React Native | `accessibilityLabel` | `accessibilityRole`, `accessibilityState` |
- Android targets at least 48x48dp. Use `sp` for text. Test TalkBack and large font size.

## 9. Automated Checks
```sh
npm i -D eslint-plugin-jsx-a11y @axe-core/playwright
```
```ts
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('checkout has no detectable violations', async ({ page }) => {
  await page.goto('/checkout')
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(result.violations).toEqual([])
})
```
Scan each state: closed, open dialog, error shown, dark theme. Playwright browsers do not run in Acode; run in CI (E2E TESTING). Without a runner, use Lighthouse or the axe browser extension on the device or desktop.

## 10. Manual Pass (give the user these steps)
1. Unplug the mouse: Tab from the top. Every control reachable, visible, operable; order sensible.
2. Open and close each overlay. Focus goes in and comes back.
3. Screen reader: TalkBack (Android), VoiceOver (iOS/macOS), NVDA (Windows). Read by headings, landmarks and controls; submit a form empty.
4. Zoom 200% and 320px width.
5. Turn on reduced motion, dark mode and high contrast.

## 11. Severity For Audit Reports
- **Blocker:** task cannot be completed (keyboard trap, unnamed submit button).
- **Serious:** very hard (low contrast body text, lost focus).
- **Moderate / minor:** friction.
Report each as: location, problem, who is affected, WCAG criterion, exact fix.

## 12. Verification Checklist
- [ ] Keyboard-only run of every task completes.
- [ ] Focus visible, restored, never obscured.
- [ ] Names, roles, states correct; dynamic changes announced.
- [ ] Contrast measured in both themes.
- [ ] 320px and 200% zoom usable.
- [ ] axe scan clean, or each remaining item listed.

## Gotchas
- **`aria-hidden` on a focused parent:** content vanishes for screen readers → use `inert` for backgrounds.
- **`role="button"` on a div:** no Enter or Space → use `button`.
- **Live region created with its message:** not announced → render the empty region first.
- **Disabled submit button:** user cannot learn why → keep enabled and show errors, or explain next to it.
- **`display:none` label:** name disappears → use `.sr-only`.
- **Over-labelling:** `aria-label` replaces visible text → the name should contain the visible label.
- **Hover-only tooltip:** unreachable by touch and keyboard → open on focus, dismiss with Escape.
