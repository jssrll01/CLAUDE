# ECOMMERCE SKILLS
Checked: 2026-12-26.

## Purpose
Build online stores where catalog, cart, checkout, orders and stock stay consistent. A verified result never oversells, never trusts client prices and keeps a full order history.

## Scope & Triggers
- **Use when:** online shops, product catalogs, carts, orders, shipping.
- **Do NOT use when:** gateway integration details (PAYMENTS PH), walk-in sales (POS AND INVENTORY).

## 1. Non-Negotiable Guardrails
- Money is integer centavos.
- Server recalculates price, discount, shipping and total.
- Order lines snapshot name and price at purchase.
- Stock changes are atomic.
- Customers see only their own orders.
- No fake scarcity, fake reviews or hidden fees.

## 2. Core Schema
```sql
create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  sku text not null unique,
  label text not null,
  price_centavos bigint not null check (price_centavos >= 0),
  stock int not null default 0 check (stock >= 0)
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  user_id uuid,
  status text not null default 'pending_payment' check (status in
    ('pending_payment','paid','packing','shipped','delivered','cancelled','refunded')),
  subtotal_centavos bigint not null,
  shipping_centavos bigint not null,
  discount_centavos bigint not null default 0,
  total_centavos bigint not null check (total_centavos >= 0),
  contact jsonb not null,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);
create table order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid not null references variants(id),
  name_snapshot text not null,
  unit_centavos bigint not null,
  qty int not null check (qty > 0)
);
```

## 3. Reserving Stock Safely
```sql
create or replace function reserve_stock(p_variant uuid, p_qty int)
returns boolean language sql as $$
  with taken as (
    update variants set stock = stock - p_qty
    where id = p_variant and p_qty > 0 and stock >= p_qty
    returning 1
  )
  select exists (select 1 from taken);
$$;
```
- Call for every line inside one transaction; any failure rolls back all.
- Restrict who can execute it; browsers must not call it directly.
- Release stock exactly once on expiry or cancellation.

## 4. Checkout Flow
1. Validate cart (ids and quantities only).
2. Load current prices.
3. Compute totals.
4. Transaction: create order, items, reserve stock.
5. Create payment (or mark cash on delivery).
6. Confirm from the server.
An idempotency key stops double orders.

```js
export function computeTotals(lines, shipping, discount = 0) {
  const subtotal = lines.reduce((s, l) => s + l.unitCentavos * l.qty, 0);
  const applied = Math.min(Math.max(discount, 0), subtotal);
  return { subtotal, shipping, discount: applied, total: subtotal - applied + shipping };
}
```

## 5. Status Machine
pending_payment → paid → packing → shipped → delivered; cancel before shipping; refund after payment. Reject any other move and log who changed what.

## 6. Catalog and Product Page
- Search, category, filters and sort in the URL; server pagination.
- Real photos, price, variant choice, stock state, delivery and return info.
- Product structured data only with true values.
- Optimized images with fixed dimensions.

## 7. Cart
- Persist ids and quantities; refresh price and stock on view.
- Show clearly when a price or availability changed.
- Guest checkout allowed; merge carts at sign-in.

## 8. Checkout Form (PH)
- Name, mobile (`09XXXXXXXXX` or `+639XXXXXXXXX`), region, province, city or municipality, barangay, street, landmark.
- Show shipping fee and total before the pay button.
- Offer COD only if operations support it.
- Collect only what delivery needs; link the privacy policy.

## 9. After Purchase
Confirmation page with order number, email or SMS, tracking link that requires the account or an unguessable token, cancel and return instructions.

## 10. Admin Needs
Orders queue, stock edit with history, product CRUD, export, low-stock alert.

## 11. Verification Checklist
- [ ] Two buyers for the last item: only one succeeds.
- [ ] Tampered total ignored.
- [ ] Refreshing checkout creates one order.
- [ ] Old orders unchanged after price edits.
- [ ] Empty cart, sold out and payment failure states.

## Gotchas
- **Read then write stock:** race condition → conditional update.
- **Guessable order URLs:** leaked addresses.
- **Deleted products break history:** deactivate instead.
- **Rounding drift:** round once, in centavos.
