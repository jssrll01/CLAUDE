# BOOKING SYSTEM SKILLS
Checked: 2026-12-26.

## Purpose
Build appointment and reservation systems with correct schedules, database-enforced no-overlap and reliable reminders. A verified result cannot double book even under simultaneous requests.

## Scope & Triggers
- **Use when:** salons, clinics, rentals, courts, rooms, classes, any time slot booking.
- **Do NOT use when:** plain calendars without reservations.

## 1. Non-Negotiable Guardrails
- The database prevents overlap; a pre-check in code is only for display.
- Store instants as `timestamptz`; display in the venue's time zone.
- The server computes duration and price.
- Customers see only their bookings and never other names.
- Collect the minimum personal data, especially for health services.

## 2. Model
```sql
create extension if not exists btree_gist;

create table services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  minutes int not null check (minutes > 0),
  buffer_minutes int not null default 0,
  price_centavos bigint not null default 0
);
create table resources (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table weekly_hours (
  resource_id uuid not null references resources(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null check (closes > opens)
);
create table time_off (
  resource_id uuid not null references resources(id) on delete cascade,
  during tstzrange not null
);
create table bookings (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references resources(id),
  service_id uuid not null references services(id),
  customer_id uuid,
  during tstzrange not null check (not isempty(during)),
  status text not null default 'held'
    check (status in ('held','confirmed','cancelled','completed','no_show')),
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint no_overlap exclude using gist (
    resource_id with =,
    during with &&
  ) where (status in ('held','confirmed'))
);
```
Use half-open ranges `[start, end)` so back-to-back bookings are allowed. Include the buffer in `during`.

## 3. Creating a Booking
```js
try {
  await db.query(
    `insert into bookings (resource_id, service_id, customer_id, during, hold_expires_at)
     select $1, s.id, $3,
            tstzrange($4::timestamptz, $4::timestamptz + make_interval(mins => s.minutes + s.buffer_minutes)),
            now() + interval '10 minutes'
     from services s where s.id = $2`,
    [resourceId, serviceId, userId, startIso]
  );
} catch (err) {
  if (err.code === "23P01") return { ok: false, code: "slot_taken" };
  throw err;
}
```
Also verify the start is inside opening hours, outside time off, in the future and within the booking window.

## 4. Generating Slots
```js
export function slots({ open, close, step, length, busy, now }) {
  const out = [];
  for (let start = open; start + length <= close; start += step) {
    const end = start + length;
    const clash = busy.some((b) => start < b.end && end > b.start);
    if (!clash && start > now) out.push(start);
  }
  return out;
}
```
Times are epoch milliseconds. Build `open` and `close` with an explicit offset, for example `2026-12-28T09:00:00+08:00` for Manila. Zones with daylight saving need a time zone library.

## 5. Holds and Expiry
A scheduled job cancels expired holds:
```sql
update bookings set status = 'cancelled'
where status = 'held' and hold_expires_at < now();
```
Run it before inserting as well, so expired holds do not block.

## 6. User Flow
Service → staff or resource (or "any") → date → time → details → confirm → confirmation with reference and calendar file.
- Show only available times; refresh when a slot is taken.
- State cancellation and deposit policy before confirming.
- Reschedule is one transaction: update `during`, constraint checks it.

## 7. Reminders
- Table of due notifications (`booking_id`, `kind`, `send_at`, `sent_at`) with a unique key per booking and kind.
- A cron worker sends and marks them; retries are safe.
- 24 hours and 2 hours before are common.
- Email, SMS or chat only with consent; recheck status before sending.

## 8. Calendar File
```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Shop//Booking//EN
BEGIN:VEVENT
UID:booking-123@example.com
DTSTAMP:20261226T030000Z
DTSTART:20261228T010000Z
DTEND:20261228T020000Z
SUMMARY:Haircut
END:VEVENT
END:VCALENDAR
```
Lines end with CRLF in the real file.

## 9. Staff Views
Day and week agenda, walk-in entry, block time, mark completed or no-show, search by reference.

## 10. Verification Checklist
- [ ] Two simultaneous requests: one succeeds.
- [ ] Back-to-back allowed; overlap with buffer refused.
- [ ] Correct time shown from another time zone.
- [ ] Expired hold frees the slot.
- [ ] One reminder per kind.

## Gotchas
- **Check then insert:** race → exclusion constraint.
- **Date shifts a day:** parsed date-only strings as UTC.
- **Cancelled booking still blocks:** status missing from the constraint filter.
- **Spam bookings:** verify contact, rate limit, require deposit where suitable.
