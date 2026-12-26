# FORMS UX SKILLS
Checked: 2026-12-26.

## Purpose
Make forms quick to finish and hard to get wrong. A verified result keeps typed data after errors, names each problem next to its field, cannot double submit and works by keyboard and on a phone.

## Scope & Triggers
- **Use when:** sign-up, checkout, profile, settings, any multi-step or long form.
- **Do NOT use when:** a single instant toggle that saves by itself.

## 1. Non-Negotiable Guardrails
- Server validates everything; client validation is only convenience.
- Never clear the form because of an error.
- Every input has a visible label; placeholder is not a label.
- Never block paste, especially for passwords and codes.
- Ask only what you need.
- No native alert, confirm or picker popups; use custom controls with keyboard and screen reader support.
- Never autosave passwords, card data, OTPs or ID numbers to local storage.

## 2. Layout
- One column. Related fields grouped with `fieldset` and `legend`.
- Mark optional fields "(optional)".
- Input at least 16px text (stops iOS zoom), targets 44px.
- Primary button says the action: "Place order".

## 3. Correct Input Attributes
| Field | Attributes |
|---|---|
| email | type="email" autocomplete="email" |
| mobile | type="tel" inputmode="tel" autocomplete="tel" |
| one-time code | inputmode="numeric" autocomplete="one-time-code" |
| new password | type="password" autocomplete="new-password" |
| amount | inputmode="decimal" |
| name | autocomplete="name" |
Names: do not force first and last, do not reject ñ, hyphens or single names.

## 4. Validation Timing
- Validate on blur after the user typed something, and on submit.
- Once a field is in error, re-check while typing so the error clears at once.
- Do not show errors on untouched fields.

## 5. Messages
Say what to do: "Enter an 11-digit mobile number starting with 09", not "Invalid input".
```js
export function normalizePhMobile(input) {
  const s = String(input).replace(/[\s()-]/g, "");
  const m = s.match(/^(?:\+?63|0)(9\d{9})$/);
  return m ? "+63" + m[1] : null;
}

export function validate(values) {
  const errors = {};
  if (!values.name?.trim()) errors.name = "Enter your name";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email ?? "")) errors.email = "Enter an email like ana@example.com";
  if (!normalizePhMobile(values.mobile ?? "")) errors.mobile = "Enter an 11-digit mobile number starting with 09";
  return errors;
}
```

## 6. Accessible Error Markup
```html
<div class="field">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email" aria-invalid="true" aria-describedby="email-error">
  <p id="email-error" class="error">Enter an email like ana@example.com</p>
</div>
```
Long forms: on failed submit show a summary at the top with links to fields, and move focus to it. Short forms: focus the first bad field. Error = icon, text and border, not red alone.

## 7. Submitting
```js
let sending = false;
export async function submit(form, send, showErrors) {
  if (sending) return;
  const values = Object.fromEntries(new FormData(form));
  const errors = validate(values);
  if (Object.keys(errors).length) return showErrors(errors);
  sending = true;
  const button = form.querySelector("[type=submit]");
  button.setAttribute("aria-busy", "true");
  try {
    const result = await send(values, { idempotencyKey: form.dataset.key ||= crypto.randomUUID() });
    if (result?.errors) showErrors(result.errors);
    else delete form.dataset.key;
  } catch {
    showErrors({ form: "Could not send. Check your connection and try again." });
  } finally {
    sending = false;
    button.removeAttribute("aria-busy");
  }
}
```
Use `novalidate` on the form so your own messages show. The server stores the idempotency key so a retry does not create two orders. Keep the key until success.

## 8. Libraries
React: React Hook Form + Zod (share the schema with the server). Vue: VeeValidate. Small forms need no library.

## 9. Multi-Step Forms
- Only when steps are meaningful; show "Step 2 of 4" and step names.
- Validate the current step before Next.
- Back keeps values; browser back goes to the previous step.
- Review step with Edit links before final submit.
- Put each step in the URL or history.

## 10. Autosave
```js
export function createDraft(key, storage = localStorage, ttlMs = 7 * 864e5) {
  const SECRET = /pass|otp|pin|card|cvv|token|id_?number/i;
  return {
    save(values) {
      const safe = Object.fromEntries(Object.entries(values).filter(([k]) => !SECRET.test(k)));
      try { storage.setItem(key, JSON.stringify({ at: Date.now(), safe })); return true; } catch { return false; }
    },
    load() {
      try {
        const d = JSON.parse(storage.getItem(key));
        return d && Date.now() - d.at < ttlMs ? d.safe : null;
      } catch { return null; }
    },
    clear() { try { storage.removeItem(key); } catch { /* storage blocked */ } },
  };
}
```
- Debounce about 800 ms; also save on `visibilitychange`.
- Show "Draft saved" quietly; offer Restore and Discard.
- Include user id in the key; clear on submit and logout.
- Server drafts: send a version number and reject stale writes so one device does not overwrite another.
- Warn on leaving only when there are unsaved changes that autosave did not keep.

## 11. Verification Checklist
- [ ] Submit empty, wrong and very long input.
- [ ] Offline submit keeps data and explains.
- [ ] Double tap creates one record.
- [ ] Keyboard only and screen reader labels work.
- [ ] On-screen keyboard does not hide the button.
- [ ] Server rejects the same bad input.

## Gotchas
- **Disabled submit until valid** hides why; keep it enabled.
- **type="number"** for phone or card drops zeros and adds spinners.
- **Autofill** may not fire input events; read values at submit.
- **Enter key** should submit, except inside textarea.
