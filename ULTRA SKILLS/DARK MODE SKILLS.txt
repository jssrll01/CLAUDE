# DARK MODE SKILLS
Checked: 2026-12-26.

## Purpose
Offer light, dark and system themes from semantic tokens, with readable contrast, no flash and a saved choice. A verified result has no unstyled patch in either theme.

## Scope & Triggers
- **Use when:** adding or fixing themes, contrast problems, theme toggle.
- **Do NOT use when:** choosing the brand palette from scratch (COLOR PALETTE).

## 1. Non-Negotiable Guardrails
- Components use semantic tokens only.
- Three choices: System, Light, Dark.
- No flash of the wrong theme on load.
- Contrast: 4.5:1 for normal text, 3:1 for large text and interface boundaries or icons that carry meaning (WCAG 2.2 AA).
- Color is never the only signal.
- The toggle uses real icons and an accessible name.

## 2. Tokens
```css
:root {
  color-scheme: light;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --text: #0f172a;
  --text-muted: #475569;
  --border: #e2e8f0;
  --accent: #1d4ed8;
  --on-accent: #ffffff;
  --danger: #b91c1c;
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #0b1120;
  --surface: #121a2b;
  --surface-raised: #1a2438;
  --text: #e5e7eb;
  --text-muted: #a5b0c2;
  --border: #2a3650;
  --accent: #7aa7ff;
  --on-accent: #0b1120;
  --danger: #fca5a5;
}
```

## 3. No-Flash Script (in `head`, before styles render)
```js
(function () {
  var saved;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  var dark = saved === "dark" || (saved !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
})();
```
If a Content Security Policy blocks inline scripts, allow it by hash or nonce.

## 4. Controller
```js
const media = matchMedia("(prefers-color-scheme: dark)");
const read = () => { try { return localStorage.getItem("theme") || "system"; } catch { return "system"; } };

export function applyTheme(choice = read()) {
  const dark = choice === "dark" || (choice === "system" && media.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1120" : "#f8fafc");
}
export function setTheme(choice) {
  try { localStorage.setItem("theme", choice); } catch { /* private mode */ }
  applyTheme(choice);
}
media.addEventListener("change", () => applyTheme());
window.addEventListener("storage", (e) => { if (e.key === "theme") applyTheme(); });
```
Signed-in users may also save it to their profile.

## 5. Dark Design Rules
- Dark grey or navy, not pure black with pure white text.
- Elevation is a lighter surface, not a stronger shadow.
- Reduce saturation of accents.
- Borders separate where shadows disappear.
- Dim large images slightly only if needed; provide dark logo variants.
- Charts, maps, code blocks, third-party widgets and emails need their own check.

## 6. Contrast Check
```js
function lum(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
```
Test every text/background pair in both themes.

## 7. Framework Notes
- Tailwind v4: see the `@custom-variant` setup in TAILWIND.
- Server rendering: set the attribute from a cookie, or use the head script and avoid rendering theme-dependent markup on the server.
- Capacitor or PWA: update status bar and theme color.

## 8. Hunting Hard-Coded Colors
```sh
grep -rnE "#[0-9a-fA-F]{3,8}\b|bg-white|text-black" src
```

## 9. Verification Checklist
- [ ] All screens, dialogs, menus, inputs, toasts in both themes.
- [ ] Focus ring visible in both.
- [ ] Reload keeps the choice with no flash.
- [ ] System change applies when set to System.

## Gotchas
- **White inputs or scrollbars:** missing `color-scheme`.
- **Invisible icons:** fixed fill → `currentColor`.
- **Autofill turns fields pale:** style `:autofill`.
- **Transparent PNG logo disappears:** supply a variant.
