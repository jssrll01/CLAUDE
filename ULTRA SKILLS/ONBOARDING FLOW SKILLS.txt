# ONBOARDING FLOW SKILLS
Checked: 2026-12-26.

## Purpose
Get a new user to the first useful result with the fewest steps. A verified result can be skipped, resumed and measured.

## Scope & Triggers
- **Use when:** first launch, sign-up, setup wizards, first-run tips, activation problems.
- **Do NOT use when:** login security (SECURITY files), permission mechanics (ANDROID PERMISSIONS).

## 1. Non-Negotiable Guardrails
- Show value before demanding an account when the product allows.
- Ask only what is needed now.
- Every non-essential step can be skipped.
- Request permissions at the moment of use.
- No pre-checked consent; marketing consent is separate.
- Never lose progress or typed data.

## 2. Find the Value Moment
Write one sentence: "A new user gets value when ____."
Examples: first expense recorded, first product listed, first booking received.
List every step before it and remove or postpone each one that is not required.

## 3. Patterns
| Pattern | Use when |
|---|---|
| straight into the product with a good empty state | simple tools |
| one question personalizes setup | distinct user types |
| short wizard (3 steps or fewer) | configuration is required |
| checklist | setup spread over time |
| sample data, clearly labeled and removable | empty product is confusing |
| contextual hint | advanced feature |
Avoid long intro carousels and forced tours.

## 4. State Model
```js
const STEPS = ["shop-name", "first-product", "share-link"];

export function nextStep(progress) {
  return STEPS.find((s) => !progress.done.includes(s) && !progress.skipped.includes(s)) ?? null;
}
export function complete(progress, step) {
  return { ...progress, done: [...new Set([...progress.done, step])] };
}
export function skip(progress, step) {
  return { ...progress, skipped: [...new Set([...progress.skipped, step])] };
}
```
- Store on the account so it follows the user; version it.
- Returning users never see it again unless they open it.

## 5. Sign-Up
- Offer passwordless or social sign-in where appropriate.
- Email, then only what is required.
- Verify without trapping: resend, change address, clear timing.
- Show password, allow paste and password managers.

## 6. Screen Rules
- One goal per screen, one primary button, visible Skip and Back.
- Progress shown as "2 of 3".
- Sensible defaults prefilled.
- Keyboard does not cover the button on phones.

## 7. Checklist Component
Three to five items, each a real action that opens the right place, ticks itself from real data, dismissible.

## 8. Copy Example
```text
What is your shop called?
Customers see this on receipts. You can change it later.
[Shop name]
[Continue]   Skip for now
```

## 9. Measure
| Event | Meaning |
|---|---|
| signup_completed | account exists |
| onboarding_step_completed | with step name |
| onboarding_skipped | where |
| first_value | the value moment |
Activation rate = users with `first_value` within a set time / new users. See ANALYTICS.

## 10. Improve
Find the biggest drop, watch a real person try it, change one thing, compare.

## 11. Verification Checklist
- [ ] Fresh account reaches value without help.
- [ ] Closing midway and returning resumes.
- [ ] Skip everything still leaves a usable app.
- [ ] Denied permissions do not block.
- [ ] Demo data is marked and removable.

## Gotchas
- **Tour nobody reads:** teach at the point of use.
- **Required fields "for marketing":** raise drop-off.
- **Onboarding shows again on new device:** stored only locally.
- **Fake data mixed with real:** harms trust and reports.
