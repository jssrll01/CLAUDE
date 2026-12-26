# ICONOGRAPHY SKILLS
Checked: 2026-12-26.

## Purpose
Use one consistent icon set with correct sizes, alignment and accessible names. A verified result has no mixed styles, emoji icons or unnamed buttons.

## Scope & Triggers
- **Use when:** choosing or adding icons, icon buttons, navigation bars, custom SVG.
- **Do NOT use when:** app launcher icon generation (PWA), illustrations.

## 1. Non-Negotiable Guardrails
- One set per product; Lucide is the project default.
- Never emojis as interface icons.
- Icons use `currentColor`.
- Icon-only controls have an accessible name.
- Do not use brand logos except to refer to that brand under its guidelines.
- Check the set's license.

## 2. Sizes and Stroke
| Use | Size |
|---|---|
| inline with small text | 16 |
| buttons, inputs, lists | 20 |
| navigation | 24 |
| empty states | 32 to 48 |
- Stroke 1.5 to 1.75 throughout.
- Touch target at least 44x44 even when the icon is 20.

## 3. React
```jsx
import { Trash2 } from "lucide-react";

export function IconButton({ icon: Icon, label, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className="icon-button" {...props}>
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

<IconButton icon={Trash2} label="Delete order" onClick={remove} />
```
```css
.icon-button { display: inline-grid; place-items: center; width: 2.75rem; height: 2.75rem; border-radius: 0.5rem; }
```
- Import named icons only so unused ones are dropped.
- Other stacks: `lucide`, `lucide-vue-next`, `@lucide/svelte`, `lucide-react-native`.

## 4. Meaning
| Action | Common icon |
|---|---|
| add | plus |
| edit | pencil |
| delete | trash |
| close | x |
| search | magnifier |
| settings | gear or sliders |
| share | share |
| more | ellipsis |
- One icon, one meaning.
- Unfamiliar actions get text labels.
- Bottom navigation: icon plus label.

## 5. Alignment
```css
.with-icon { display: inline-flex; align-items: center; gap: 0.5rem; }
.with-icon svg { flex-shrink: 0; }
```

## 6. Custom SVG
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none"
     stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"
     aria-hidden="true" focusable="false">
  <path d="M4 12h16M12 4v16"/>
</svg>
```
- Same 24 grid, padding and caps as the set.
- Remove editor metadata; optimize with SVGO.
- Never inject user-supplied SVG inline; it can carry scripts.

## 7. Accessibility
- Decorative beside text: `aria-hidden="true"`.
- Meaningful alone: name on the control, or `role="img"` with `aria-label` for non-interactive status.
- Status uses icon plus text, not color alone.
- Mirror directional arrows in right-to-left layouts.

## 8. Audit
```sh
grep -rnE "react-icons|font-awesome|@mui/icons|heroicons|phosphor" package.json src
grep -rnP "[\x{1F300}-\x{1FAFF}]" src 2>/dev/null
```
The second command needs GNU grep; on BusyBox search with Python.

## 9. Verification Checklist
- [ ] One set, one stroke width.
- [ ] Every icon button has a name.
- [ ] Visible in both themes.
- [ ] Targets large enough.

## Gotchas
- **Fuzzy icons:** odd sizes or scaled strokes.
- **Huge bundle:** importing the whole set dynamically.
- **Icon guessed wrong by users:** add text.
- **Icon fonts showing boxes:** prefer SVG.
