# ANALYTICS SKILLS
Checked: 2026-12-26. Engineering guidance, not legal advice; check the Data Privacy Act (RA 10173) duties for the project.

## Purpose
Measure what helps decisions while collecting as little as possible. A verified result has a written event plan, no personal data in events and a way to opt out.

## Scope & Triggers
- **Use when:** tracking usage, funnels, activation, retention, choosing an analytics tool.
- **Do NOT use when:** server logs and error monitoring (operations files), business dashboards from the app's own records (ADMIN DASHBOARD).

## 1. Non-Negotiable Guardrails
- Start from a question, then an event.
- No names, emails, phone numbers, addresses, message text, precise location or tokens in events or URLs.
- Say what is collected in the privacy notice.
- Get consent where required, including for tracking cookies and third-party SDKs.
- Declare collection in store data safety forms.
- Never show made-up metrics.

## 2. Plan
| Question | Event | Properties | Decision it drives |
|---|---|---|---|
| Do visitors try it? | `demo_opened` | source | improve hero |
| Do users reach value? | `first_value` | days_since_signup | fix onboarding |
| Where does checkout fail? | `checkout_failed` | step, code | fix step |

Names: `object_action`, lowercase, stable.

## 3. Tools
Privacy-focused options (Plausible, Umami, Cloudflare Web Analytics), product analytics (PostHog), Google Analytics when the owner needs it. Compare cost, hosting location, cookies and retention.

## 4. Wrapper
```js
const ALLOWED = {
  demo_opened: ["source"],
  first_value: ["days"],
  checkout_failed: ["step", "code"],
};

export function track(name, props = {}) {
  const keys = ALLOWED[name];
  if (!keys || navigator.doNotTrack === "1" || localStorage.getItem("analytics") === "off") return;
  const clean = Object.fromEntries(keys.filter((k) => k in props).map((k) => [k, String(props[k]).slice(0, 60)]));
  const body = JSON.stringify({ name, props: clean, path: location.pathname });
  navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
}
```
- Strip ids and tokens from paths before sending.
- Analytics failure never breaks the app.

## 5. Own Events Table
```sql
create table events (
  id bigint generated always as identity primary key,
  name text not null,
  anon_id text,
  props jsonb not null default '{}',
  at timestamptz not null default now()
);
create index on events (name, at);
```
Validate name, size and rate on the server; delete old rows on a schedule.

## 6. Useful Metrics
| Metric | Definition |
|---|---|
| activation | new users reaching first value / new users |
| retention | cohort active again in week N / cohort size |
| funnel conversion | step n+1 / step n |
| error rate | failed actions / attempts |
| North Star | one measure of value delivered |
Pair each number with a period and comparison.

## 7. Funnel Query
```sql
select
  count(distinct anon_id) filter (where name = 'demo_opened') as opened,
  count(distinct anon_id) filter (where name = 'first_value') as reached
from events where at >= now() - interval '30 days';
```
This counts users per event, not strict order; say so.

## 8. Reading Results
- Small samples mislead.
- Correlation is not cause.
- Exclude your own and test traffic.
- Review monthly and delete events nobody uses.

## 9. Verification Checklist
- [ ] Network tab shows no personal data.
- [ ] Opt-out stops sends.
- [ ] Each event maps to a question.
- [ ] Privacy notice matches.

## Gotchas
- **Double page views in single-page apps:** track once per route change.
- **Ad blockers:** numbers are a lower bound.
- **Vanity totals:** prefer rates.
- **Event names drifting:** central allowlist.
