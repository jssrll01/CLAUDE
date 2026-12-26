# EMAIL TEMPLATES SKILLS
Checked: 2026-12-26. Mail client support and sender rules change.

## Purpose
Send transactional emails that arrive, render across clients and tell the reader exactly what happened. A verified result reads well with images off and on a phone.

## Scope & Triggers
- **Use when:** verification, reset, receipts, order and booking notices.
- **Do NOT use when:** sending setup code only (INTEGRATIONS), bulk marketing without consent.

## 1. Non-Negotiable Guardrails
- Send from a server with the key in environment variables.
- Escape every user value in HTML.
- Never email passwords or full payment details.
- Reset and verify links are single use and expire.
- Always include a plain text part.
- Authenticate the domain: SPF, DKIM and DMARC.

## 2. Deliverability
- All senders need authentication; bulk senders (about 5,000 a day to a provider) have stricter rules, including one-click unsubscribe for marketing mail.
- Separate transactional from marketing streams.
- Handle bounces and complaints; stop sending to them.
- Subdomain such as `mail.example.com` protects the main domain.

## 3. Rendering Rules
- Tables for layout, inline styles, width about 600px, fluid on small screens.
- System font stacks; web fonts are unreliable.
- No JavaScript, forms, video or external CSS; grid and flex are unreliable.
- Images have `alt` and dimensions and are not the only content.
- Buttons are styled links.
- Keep HTML under about 100 KB to avoid clipping.

## 4. Template
```js
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function orderEmail({ shop, name, number, total, url }) {
  if (!/^https:\/\//.test(url)) throw new Error("Link must be https");
  const subject = `Order ${number} received`;
  const text = `Hi ${name},\n\nWe received order ${number} (${total}).\nView it: ${url}\n\n${shop}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f1f5f9;">
<div style="display:none;max-height:0;overflow:hidden;">Total ${esc(total)}. View your order.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;">
<tr><td style="padding:32px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:16px;line-height:1.6;">
<h1 style="margin:0 0 16px;font-size:22px;">Order ${esc(number)} received</h1>
<p style="margin:0 0 16px;">Hi ${esc(name)}, we received your order. Total: <strong>${esc(total)}</strong>.</p>
<p style="margin:0 0 24px;"><a href="${esc(url)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;">View order</a></p>
<p style="margin:0;font-size:13px;color:#475569;">Or open this link: ${esc(url)}</p>
</td></tr></table>
<p style="font-family:Arial,sans-serif;font-size:12px;color:#475569;">${esc(shop)}</p>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
```
Outlook desktop ignores some rounding and padding; accept or add conditional markup.
Tools such as MJML or React Email can generate compatible HTML.

## 5. Dark Mode
Clients may invert colors on their own. Use solid backgrounds, mid-tone logos with padding, and test; do not depend on media queries.

## 6. Subjects and Content
Specific subject, preheader, main fact first, one action, why they got it, support contact. For security mail: "If you did not request this, ignore it."

## 7. Sending Reliably
Queue the send, idempotency key per event, retry with backoff, log status and provider id (not full body). Rate limit verification and reset requests.

## 8. Testing
Send to Gmail and Outlook on phone and desktop; images off; long names; `<script>` as a name.

## 9. Verification Checklist
- [ ] SPF, DKIM, DMARC pass in message headers.
- [ ] Links correct for production.
- [ ] Text part present.
- [ ] No duplicate sends on retry.

## Gotchas
- **Lands in spam:** unauthenticated domain or `onmicrosoft`-style default sender.
- **Broken images:** relative paths → absolute HTTPS.
- **Reset link used by a scanner:** require a button click on the page before consuming.
- **localhost links in production:** base URL from environment.
