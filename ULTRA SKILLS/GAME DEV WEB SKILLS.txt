# GAME DEV WEB SKILLS
Checked: 2026-12-26.

## Purpose
Build browser games with a stable loop, touch and keyboard input, reliable collision and versioned saves. A verified result plays the same on 60 Hz and 120 Hz screens and pauses correctly.

## Scope & Triggers
- **Use when:** canvas or DOM games, simulation games, board games, game feel.
- **Do NOT use when:** UI transitions in normal apps (MOTION files), server-authoritative realtime transport (REALTIME FEATURES).

## 1. Non-Negotiable Guardrails
- Original names, art, characters and music, or properly licensed ones.
- Movement depends on time, not frame count.
- Separate update (rules) from render (drawing).
- Never trust the client for scores, currency or multiplayer results.
- Audio starts only after a user gesture.
- No pay-to-gamble mechanics for minors; no hidden odds.

## 2. Plan
Core loop in one sentence, controls, win and lose, smallest playable version. Build that first.

## 3. Choose
| Need | Tool |
|---|---|
| menus, cards, board | React or DOM |
| 2D action | Canvas 2D |
| many sprites, physics, tilemaps | Phaser or PixiJS |
| 3D | Three.js |

## 4. Fixed Timestep Loop
```js
export function startLoop(update, render) {
  const STEP = 1 / 60;
  let last = performance.now();
  let acc = 0;
  let id = 0;
  function frame(now) {
    acc += Math.min((now - last) / 1000, 0.25);
    last = now;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    render(acc / STEP);
    id = requestAnimationFrame(frame);
  }
  id = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(id);
}
```
Pause on `visibilitychange`; reset `last` on resume.

## 5. Sharp Canvas
```js
export function fitCanvas(canvas, width, height) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
```

## 6. Input
```js
export const keys = new Set();
addEventListener("keydown", (e) => keys.add(e.code));
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

export function pointerIn(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
```
- Use pointer events; `touch-action: none` on the play area; `setPointerCapture` for drags.
- Large on-screen controls; support two thumbs.

## 7. Collision
```js
export const hitRect = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const hitCircle = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= (a.r + b.r) ** 2;
```
- Resolve one axis at a time against walls.
- Fast objects tunnel: substep or sweep.
- Many objects: spatial grid.

## 8. State and Scenes
Explicit states: `menu`, `playing`, `paused`, `over`. One function per transition. Keep world data as plain objects; in React keep the fast world in refs and publish only HUD values to state.

## 9. Saves
```js
const KEY = "game-save";
const VERSION = 2;
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, at: Date.now(), state })); return true; }
  catch { return false; }
}
export function load(fresh) {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (!data) return fresh();
    if (data.v === 1) return { ...fresh(), ...data.state };
    return data.v === VERSION ? data.state : fresh();
  } catch { return fresh(); }
}
```
Autosave at checkpoints and on `visibilitychange`. Cloud saves need auth and conflict rules.

## 10. Feel and Audio
Instant response, small screen shake and hit pause sparingly (respect reduced motion), sound with mute and volume saved.

## 11. Performance and Testing
Preload assets with a progress bar, sprite atlases, object pools, no allocations in hot loops. Test on a low-end phone. Seeded random numbers make bugs repeatable.

## 12. Verification Checklist
- [ ] Same speed at different refresh rates.
- [ ] Touch and keyboard both work.
- [ ] Pause, resume, restart without duplicate loops.
- [ ] Corrupt save does not crash.

## Gotchas
- **Game speeds up after restart:** old loop still running → cancel it.
- **Blurry canvas:** device pixel ratio ignored.
- **Stuck key:** focus lost → clear on blur.
- **Page scrolls while playing:** `touch-action`.
