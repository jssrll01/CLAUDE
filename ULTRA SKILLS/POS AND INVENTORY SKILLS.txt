# POS AND INVENTORY SKILLS
Checked: 2026-12-26. Tax and receipt rules change; confirm with an accountant or the BIR district office. Not tax advice.

## Purpose
Run sales, stock, receipts and daily reports for small shops, including when the internet drops. A verified result's cash, sales and stock reconcile every day.

## Scope & Triggers
- **Use when:** cashier screens, sari-sari or food stall systems, stock tracking, shift and daily reports.
- **Do NOT use when:** online storefront (ECOMMERCE), sync mechanics (OFFLINE-FIRST DATA).

## 1. Non-Negotiable Guardrails
- Completed sales are never edited or deleted; use void or return entries with reason and approver.
- Stock is a ledger of movements.
- Integer centavos; quantities in the smallest unit sold.
- Sale numbers are unique and never reused.
- Do not print "Official Receipt" or "Invoice" from a system that is not registered for it; label it as an order slip that is not a valid tax document.

## 2. BIR Awareness
- Systems that issue invoices are registered with the BIR (RDO), which issues an acknowledgement; required invoice fields, gapless numbering and non-resettable grand totals apply.
- Structured e-invoicing has a 2026-12-31 deadline for covered taxpayers; micro taxpayers are generally not covered. Confirm the user's status.
- Senior citizen and PWD discounts have specific computation and ID recording rules.

## 3. Schema
```sql
create table items (
  id uuid primary key default gen_random_uuid(),
  barcode text unique,
  name text not null,
  unit text not null default 'pc',
  price_centavos bigint not null check (price_centavos >= 0),
  cost_centavos bigint not null default 0,
  reorder_level int not null default 0,
  active boolean not null default true
);
create table shifts (
  id uuid primary key default gen_random_uuid(),
  cashier_id uuid not null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_cash bigint not null,
  counted_cash bigint
);
create table sales (
  id uuid primary key,
  number bigint generated always as identity unique,
  shift_id uuid not null references shifts(id),
  total_centavos bigint not null,
  tender text not null check (tender in ('cash','gcash','maya','card','credit')),
  received_centavos bigint not null,
  voided_at timestamptz,
  void_reason text,
  created_at timestamptz not null default now()
);
create table sale_lines (
  sale_id uuid not null references sales(id),
  item_id uuid not null references items(id),
  name_snapshot text not null,
  qty int not null check (qty > 0),
  unit_centavos bigint not null,
  cost_centavos bigint not null
);
create table stock_moves (
  id bigint generated always as identity primary key,
  item_id uuid not null references items(id),
  qty int not null,
  reason text not null check (reason in ('sale','void','purchase','return','damage','count')),
  ref uuid,
  created_at timestamptz not null default now()
);
create view stock_on_hand as
  select item_id, sum(qty) as on_hand from stock_moves group by item_id;
```
The client creates the sale `id`, so a retried offline sale is saved once. The identity number can skip values, so a registered invoicing system needs a controlled gapless counter instead.

## 4. Cashier Screen
- Big targets, search and barcode field focused.
- Tap to add, adjust quantity, remove.
- Running total always visible.
- Cash keypad with quick amounts and computed change.
- Works one-handed on a phone and on a tablet.
- Confirm only for void and clearing a cart.

```js
export function change(total, received) {
  if (!Number.isInteger(total) || !Number.isInteger(received) || received < total) return null;
  return received - total;
}
export const vatFromInclusive = (total) => Math.round((total * 12) / 112);
```
Apply VAT lines only for VAT-registered businesses and vatable items.

## 5. Inventory
- Receiving: purchase move with cost.
- Physical count: enter counted quantity, post the difference as `count`.
- Low stock list from `reorder_level`.
- Expiry or batch tracking for food and medicine when needed.
- Decide whether negative stock is allowed; flag it for review.

## 6. Daily Report
```sql
select tender, count(*) as sales, sum(total_centavos) as total
from sales
where voided_at is null
  and created_at >= ($1::date::timestamp at time zone 'Asia/Manila')
  and created_at < (($1::date + 1)::timestamp at time zone 'Asia/Manila')
group by tender;
```
Include gross sales, voids, discounts, tender breakdown, expected cash (opening + cash sales - cash out), counted cash, difference, top items and gross profit.

## 7. Offline
Catalog cached locally; sales saved to IndexedDB with a queue; visible "not yet synced" count; block end-of-day close until synced or acknowledged.

## 8. Receipts
Thermal widths 58mm or 80mm; print CSS with `@media print` and `@page { margin: 0 }`; shop name, date, items, total, tender, change, sale number, and the non-valid notice when applicable. Bluetooth printing needs device testing.

## 9. Roles
Cashier sells; supervisor voids and discounts; owner sees costs and reports. Enforce on the server.

## 10. Verification Checklist
- [ ] Totals equal sum of lines.
- [ ] Void restores stock and appears in the report.
- [ ] Offline sale syncs once.
- [ ] Day boundary follows Manila time.

## Gotchas
- **Stock column edited by hand:** history lost → movements.
- **Report off by eight hours:** UTC day used.
- **Cost changes rewrite past profit:** snapshot cost per line.
- **Scanner types into the wrong field:** manage focus.
