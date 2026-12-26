# CALENDAR AND TIMEZONE SKILLS
Checked: 2026-12-26. Holiday lists and time zone rules change.

## Purpose
Handle dates, times and recurring events so nothing shifts a day or an hour. A verified result behaves the same on any device time zone.

## Scope & Triggers
- **Use when:** date pickers, deadlines, schedules, recurrence, "wrong date" bugs, calendar export.
- **Do NOT use when:** reservation conflicts (BOOKING SYSTEM).

## 1. Non-Negotiable Guardrails
- Decide the kind of value first (table below).
- Store instants as `timestamptz` or UTC ISO strings.
- Keep the IANA zone name (`Asia/Manila`), not just an offset, for future events.
- Never add 24 hours to mean "tomorrow" across zones with daylight saving.
- Format with an explicit `timeZone`.
- Server time decides deadlines, never the device clock.

## 2. Kinds of Time
| Kind | Example | Store |
|---|---|---|
| instant | payment made | timestamptz |
| calendar date | birthday, due date | `date` / `YYYY-MM-DD` |
| wall time | store opens 9:00 | `time` + zone |
| future local event | meeting next March 3 PM | local date-time + zone |
| duration | 90 minutes | integer |

## 3. JavaScript Safety
```js
new Date("2026-03-01");            // midnight UTC, can show Feb 28 in the Americas
new Date("2026-03-01T00:00");      // midnight local
new Date(2026, 2, 1);              // local; month is zero based

export function todayIn(zone, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export const showManila = (iso) =>
  new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
```
- Libraries: `date-fns` with `@date-fns/tz`, or Luxon. `Temporal` where supported or polyfilled.

## 4. SQL
```sql
-- everything that happened on one Manila day
select * from sales
where created_at >= ($1::date::timestamp at time zone 'Asia/Manila')
  and created_at < (($1::date + 1)::timestamp at time zone 'Asia/Manila');
```
Use half-open ranges. Never `between` with `23:59:59`.

## 5. Month Math
```js
export function addMonthsClamped(isoDate, months) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}
```
Always calculate from the original start date (`start + n months`), or a 31st drifts to the 28th forever.

## 6. Recurrence
- Store the rule (RFC 5545 `RRULE`) plus start, zone, end and exceptions; do not create infinite rows.
```text
FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270331T155959Z
FREQ=MONTHLY;BYDAY=-1FR
```
- Expand only the visible window; use a maintained library (`rrule`) and test its time zone behavior.
- Edits: this event, this and following, or all. Model exceptions and overrides.
- Decide what "31st" or February 29 does.

## 7. Calendar UI
- Custom picker (project rule) on a tested primitive with keyboard support.
- Show the zone when users may differ.
- Week start setting; agenda list on phones.
- Accept typed dates and show the month name to avoid confusion.

## 8. Exchange
`.ics` needs `UID`, `DTSTAMP`, `DTSTART`, CRLF line endings; use `TZID` for local recurring events. Calendar API sync needs consent and narrow scopes.

## 9. Philippines
UTC+8, no daylight saving. Holidays come from yearly proclamations; keep them in an editable table, not in code.

## 10. Scheduled Jobs
Cron often runs in UTC: 8:00 AM Manila is `0 0 * * *`. Jobs are idempotent and record the date processed.

## 11. Verification Checklist
- [ ] Run with `TZ=UTC`, `TZ=Asia/Manila`, `TZ=America/New_York`.
- [ ] Month ends, leap day, year end.
- [ ] A DST zone if users travel.
- [ ] Date-only values never shift.

## Gotchas
- **Birthday one day early:** date parsed as UTC.
- **Report cuts at 8 AM:** grouped by UTC day.
- **Weekly event moves an hour:** stored as UTC instants instead of local plus zone.
- **`getMonth()` off by one:** zero based.
