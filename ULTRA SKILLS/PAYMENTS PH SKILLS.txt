# PAYMENTS PH SKILLS
Checked: 2026-12-26. Gateway APIs, fees and requirements change; read the current official docs.

## Purpose
Accept GCash, Maya, QR Ph and cards in the Philippines through a licensed gateway or a clearly manual flow. A verified result marks orders paid only from server-verified evidence.

## Scope & Triggers
- **Use when:** checkout in PHP, e-wallets, payment webhooks, refunds, manual transfer proof.
- **Do NOT use when:** general webhook theory only (INTEGRATIONS), cart and orders (ECOMMERCE).

## 1. Non-Negotiable Guardrails
- Amounts are computed on the server from database prices, in centavos.
- Secret keys stay on the server.
- A success redirect is never proof of payment.
- Never ask for or store MPIN, OTP, password or card numbers.
- A screenshot is not proof of payment.
- Store every provider reference and event.

## 2. Options
| Option | Fits | Notes |
|---|---|---|
| PayMongo | hosted checkout with GCash, Maya, QR Ph, cards | needs account activation |
| Maya Checkout | direct Maya business integration | |
| Xendit | many channels and payouts | |
| Personal or static QR with manual check | very small shops | staff verify in the wallet history; check the provider's terms for business use |
Compare current fees, settlement time, required business documents and supported methods.

## 3. Order and Payment Model
```sql
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  provider text not null,
  provider_ref text,
  amount_centavos bigint not null check (amount_centavos > 0),
  currency text not null default 'PHP',
  status text not null default 'pending'
    check (status in ('pending','paid','failed','expired','refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (provider, provider_ref)
);
create table payment_events (
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);
```

## 4. PayMongo Hosted Checkout
```js
export async function createCheckout(order, env) {
  const res = await fetch("https://api.paymongo.com/v2/checkout_sessions", {
    method: "POST",
    headers: {
      authorization: "Basic " + btoa(env.PAYMONGO_SECRET_KEY + ":"),
      "content-type": "application/json",
    },
    body: JSON.stringify({ data: { attributes: {
      line_items: order.lines.map((l) => ({ name: l.name, amount: l.unitCentavos, currency: "PHP", quantity: l.qty })),
      payment_method_types: ["gcash", "paymaya", "qrph"],
      success_url: `${env.APP_URL}/orders/${order.id}?return=success`,
      cancel_url: `${env.APP_URL}/orders/${order.id}?return=cancel`,
      reference_number: order.number,
    } } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`checkout failed ${res.status}`);
  const { data } = await res.json();
  return { sessionId: data.id, url: data.attributes.checkout_url };
}
```
Confirm method names and response shape against the current API reference and test mode.

## 5. PayMongo Signature
Header `Paymongo-Signature: t=...,te=...,li=...`. Signed text is `t + "." + rawBody`, HMAC-SHA256 with the webhook secret. `te` is test mode, `li` is live.
```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyPaymongo(raw, header, secret, live) {
  const parts = Object.fromEntries(String(header ?? "").split(",").map((p) => p.split("=")));
  const given = parts[live ? "li" : "te"];
  if (!parts.t || !given) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
  return a.length === b.length && timingSafeEqual(a, b) && fresh;
}
```
Event for hosted checkout: `checkout_session.payment.paid`. If legitimate retries are rejected as old, widen the time window and rely on event ids.

## 6. Maya Notes
- Webhook events: `PAYMENT_SUCCESS`, `PAYMENT_FAILED`, `PAYMENT_EXPIRED`, `PAYMENT_CANCELLED` (and `AUTHORIZED` for cards).
- Follow Maya's webhook security page and IP allowlist, then confirm status with a server-side payment lookup.
- Answer 200 within 5 seconds; expect retries.

## 7. Xendit Notes
Compare the `x-callback-token` header with your stored token in constant time, then match amount and reference.

## 8. Applying a Verified Event
In one transaction: insert the event id (stop if it exists) → load the payment by provider reference → check amount and currency → update `pending` to `paid` → update the order → queue the receipt.
```sql
update payments set status = 'paid', paid_at = now()
where id = $1 and status = 'pending' and amount_centavos = $2
returning order_id;
```

## 9. Manual GCash or Maya Flow
1. Show the official QR or account name and the exact amount.
2. Customer submits the reference number.
3. Order status: `awaiting_verification`.
4. Staff find the reference and amount in the wallet's own history, not in the screenshot.
5. Staff approve or reject; the action is logged.
- Unique constraint on reference number stops reuse.

## 10. Refunds, Expiry, Reconciliation
- Refunds go through the gateway and are recorded; partial refunds have their own rows.
- Expire unpaid orders and release stock.
- Daily: compare gateway report with `payments`; investigate differences.

## 11. Verification Checklist
- [ ] Changing the price in the browser has no effect.
- [ ] Forged or repeated webhook does nothing extra.
- [ ] Cancel, fail, expire and success paths tested in sandbox.
- [ ] Live keys only in production.

## Gotchas
- **100x wrong amount:** pesos sent as centavos.
- **Signature never matches:** body was parsed before verification.
- **Paid but order pending:** webhook URL wrong or blocked → check gateway logs and poll as backup.
- **Fake receipt accepted:** verification relied on an image.
