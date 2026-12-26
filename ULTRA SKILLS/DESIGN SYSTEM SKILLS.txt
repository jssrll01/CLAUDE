# DESIGN SYSTEM SKILLS
Checked: 2026-12-26. Design Tokens Community Group format reached a stable version (2025.10).

## Purpose
Create shared tokens, components and rules so every screen looks like one product. A verified result lets a new screen be built from existing parts with no new raw values.

## Scope & Triggers
- **Use when:** multiple screens or apps, inconsistent UI, component library, brand handover.
- **Do NOT use when:** a one-page throwaway, art direction for a single design (DESIGN INTELLIGENCE).

## 1. Non-Negotiable Guardrails
- Inventory existing UI before inventing.
- Do not restyle working screens without being asked.
- Components consume semantic tokens only.
- Every component documents states and accessibility.
- Add a component when a pattern repeats, not before.

## 2. Workflow
1. Audit: list colors, sizes, radii, buttons, inputs.
2. Merge near-duplicates.
3. Define tokens.
4. Build core components.
5. Document usage.
6. Migrate screen by screen, with approval.

```sh
grep -rhoE "#[0-9a-fA-F]{6}" src | sort | uniq -c | sort -rn
```

## 3. Token Layers
| Layer | Example |
|---|---|
| primitive | `blue.600` |
| semantic | `color.action.primary` |
| component | `button.primary.bg` (only if needed) |

```json
{
  "color": {
    "blue": { "600": { "$type": "color", "$value": { "colorSpace": "srgb", "components": [0.145, 0.388, 0.922] } } },
    "action": { "primary": { "$type": "color", "$value": "{color.blue.600}" } }
  },
  "space": { "4": { "$type": "dimension", "$value": { "value": 16, "unit": "px" } } }
}
```
A build tool such as Style Dictionary can generate CSS or app themes; small projects can keep CSS variables as the source.

## 4. Scales
- Space: 4, 8, 12, 16, 24, 32, 48, 64.
- Type: 12, 14, 16, 20, 24, 32, 40 with set line heights.
- Radius: 3 steps. Elevation: 3 steps. Motion: 120, 200, 320 ms.
- Breakpoints and z-index named.

## 5. Core Components
Button, IconButton, TextField, Select, Checkbox, Switch, Radio, Dialog, Sheet, Menu, Tabs, Toast, Card, Table, Badge, Avatar, Skeleton, EmptyState.
Build custom controls on tested primitives (project rule: no browser default dialogs or pickers).

## 6. Component Spec Template
```text
Name:
Purpose:           use when / do not use when
Anatomy:
Variants:          intent, size
States:            default, hover, focus, active, disabled, loading, error
Behavior:          keyboard, pointer, touch
Accessibility:     role, name, announcements
Content rules:     label length, casing
Responsive:
Example:
```

## 7. API Consistency
- Same prop names everywhere (`intent`, `size`, `disabled`, `loading`).
- Variants are limited lists, not free style props.
- Forward refs and native attributes; allow `className` for layout only.

## 8. Usage Rules Examples
- One primary button per view.
- Destructive style only for data loss.
- Dialogs for blocking decisions; sheets for tasks; toasts for confirmations.
- Spacing belongs to the parent.

## 9. Gallery
A `/styleguide` route or Storybook showing every variant and state in both themes. Keep it in sync; it doubles as visual testing.

## 10. Change Control
Version the system, list changes, deprecate before removing.

## 11. Verification Checklist
- [ ] No new raw color or spacing values in screens.
- [ ] Every component keyboard operable.
- [ ] Gallery shows all states.
- [ ] Docs match code.

## Gotchas
- **Too many variants:** the system stops guiding.
- **Token per component:** unmanageable → semantic first.
- **Gallery rot:** generate from the real components.
- **Big-bang restyle:** breaks working screens.
