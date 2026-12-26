# UX WRITING SKILLS
Checked: 2026-12-26.

## Purpose
Write interface text that tells people what happens and what to do next, in few words. A verified result reads clearly to a first-time user on a small screen.

## Scope & Triggers
- **Use when:** buttons, labels, errors, empty states, confirmations, permission prompts, notifications.
- **Do NOT use when:** marketing page structure (LANDING PAGE CONVERSION), translation mechanics (LOCALIZATION).

## 1. Non-Negotiable Guardrails
- Plain words; one idea per sentence.
- Never blame the user.
- Never invent urgency, scarcity or results.
- No emojis in buttons; real icons.
- The same thing keeps the same name everywhere.
- Say the real consequence before destructive actions.

## 2. Voice Sheet (define once per product)
```text
We sound: clear, friendly, direct.
We say: "you", "order", "staff".
We avoid: jargon, "please" in every line, exclamation marks, "oops".
Sentence case everywhere.
```

## 3. Buttons and Links
- Verb plus object: "Save order", "Send code", "Delete photo".
- Avoid "Submit", "OK", "Yes", "Click here".
- Keep to about three words.
- Loading text names the action: "Saving order".
- Link text makes sense alone.

## 4. Error Messages
Formula: what happened + why if useful + what to do.
| Weak | Better |
|---|---|
| Invalid input | Enter a mobile number like 0917 123 4567 |
| Error 500 | We could not save your order. Your details are still here. Try again. |
| Login failed | Email or password is incorrect. |
| Upload error | Photo is 8 MB. Choose one under 5 MB. |
| Network error | You are offline. We will send this when you reconnect. |
- Place field errors beside the field.
- Do not reveal whether an account exists.
- Show a reference code for support, not a stack trace.
- Promise only what the code does.

## 5. Empty States
| Type | Content |
|---|---|
| first use | what appears here, one action |
| no search results | what was searched, how to widen it |
| all done | confirm calmly |
| no permission | who can grant it |
| failed to load | retry |
```text
No orders yet
New orders show up here as soon as a customer checks out.
[Share store link]
```

## 6. Confirmations
```text
Delete 3 products?
They disappear from your store. Past orders keep their details.
[Cancel]  [Delete 3 products]
```
Prefer undo over confirmation when the action is reversible.

## 7. Success and Progress
- Say what happened: "Order saved".
- Include the next step when there is one.
- Long tasks: stage and progress, not endless spinners.

## 8. Forms
- Labels above fields; help text before the mistake, not after.
- Mark optional fields when most are required.
- Explain why sensitive data is needed.

## 9. Permissions and Notifications
- "Allow camera to scan the barcode. Photos are not saved." Only if true.
- Notifications: the event first, short, deep link to it.

## 10. Numbers and Time
"₱1,250.00", "Dec 28, 3:00 PM", "3 items". Avoid ambiguous "12/01".

## 11. Review Pass
1. Remove words that add nothing.
2. Check one term per concept.
3. Read aloud.
4. Check truncation at 320px.
5. Check screen reader labels for icon buttons.

## 12. Verification Checklist
- [ ] Every error offers a way forward.
- [ ] Every list has an empty state.
- [ ] No placeholder or lorem text.
- [ ] No claim the product cannot back up.

## Gotchas
- **Double negatives:** "Don't disable" → "Keep on".
- **Humor in failure:** frustrating when money is involved.
- **Placeholder as label:** disappears while typing.
- **Generic "Something went wrong" everywhere:** add the action that failed.
