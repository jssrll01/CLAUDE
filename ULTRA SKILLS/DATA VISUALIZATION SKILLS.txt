# DATA VISUALIZATION SKILLS
Checked: 2026-12-26.

## Purpose
Choose the chart that answers one question and build it so it is honest and readable on a phone. A verified result has a title that states the question or finding, labeled units, and the numbers available as text.

## Scope & Triggers
- **Use when:** dashboards, reports, trends, comparisons, progress.
- **Do NOT use when:** one number is enough (show a stat) or users need exact lookup (DATA TABLES).

## 1. Non-Negotiable Guardrails
- Real data only. Label sample data as sample.
- Bar charts start at zero.
- No 3D, no decorative gradients that hide values, no dual y axes unless clearly unavoidable.
- Color is never the only signal.
- Show the unit, time range and time zone.
- Missing data is a gap, not zero.

## 2. Pick The Chart
| Question | Chart |
|---|---|
| change over time | line (few periods: columns) |
| compare categories | horizontal bar, sorted |
| part of a whole, 2-4 parts | donut with labels, or one stacked bar |
| distribution | histogram |
| relation of two numbers | scatter |
| progress to target | bar with target mark |
| single value | stat with change vs previous period |
More than about 5 series: use small multiples or highlight one.

## 3. Preparing Data
```js
export function sumByDay(rows, days) {
  const totals = new Map(days.map((d) => [d, 0]));
  for (const { day, amount } of rows) if (totals.has(day)) totals.set(day, totals.get(day) + amount);
  return days.map((day) => ({ day, total: totals.get(day) }));
}

export function change(current, previous) {
  if (!previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function niceMax(value) {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
```
Use zero-fill only when "no rows" truly means zero. Money: sum integer centavos, format at the end. Group days in Asia/Manila, not UTC:
```sql
select (created_at at time zone 'Asia/Manila')::date as day, sum(total_centavos) as total
from orders
where status = 'paid'
group by 1 order by 1;
```

## 4. Library Choice
| Need | Option |
|---|---|
| React, common charts | Recharts |
| canvas, many points | Chart.js or uPlot |
| custom or unusual | D3 |
| a few bars or a sparkline | plain SVG or CSS |
Lazy load chart code.

## 5. Plain SVG Bars (No Library)
```js
// uses niceMax from section 3
export function barRects(values, width, height, gap = 8) {
  const max = niceMax(Math.max(0, ...values));
  const w = (width - gap * (values.length - 1)) / values.length;
  return values.map((v, i) => {
    const h = (Math.max(0, v) / max) * height;
    return { x: i * (w + gap), y: height - h, width: w, height: h };
  });
}
```
Negative values need a zero line; this helper is for values of zero or more.

## 6. Recharts
```jsx
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

export function Sales({ data }) {
  return (
    <figure>
      <figcaption>Daily sales, last 30 days (PHP)</figcaption>
      <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="day" minTickGap={24} />
            <YAxis width={56} />
            <Tooltip />
            <Line dataKey="total" stroke="var(--chart-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
```
The wrapper needs a height or nothing draws.

## 7. Color
- One hue for one series; a highlight color for the point of interest.
- Categories: a color-blind safe set (for example Okabe-Ito).
- Ordered values: one hue, light to dark. Above and below zero: two hues.
- Define `--chart-1...` tokens for light and dark themes.

## 8. Labels and Numbers
- Label lines directly where possible instead of a far legend.
- Short ticks: 1.2K, 3.4M; full value in tooltip.
```js
export const compact = (n) => new Intl.NumberFormat("en-PH", { notation: "compact", maximumFractionDigits: 1 }).format(n);
```
- Rotated labels are a sign to use horizontal bars.

## 9. Accessibility and Touch
- Text summary under the chart stating the main point.
- "View as table" toggle.
- Tooltips work on tap, not hover only.
- Respect reduced motion.

## 10. States
Loading skeleton of chart size; empty explains what will appear; error with Retry; one data point shows as a stat or dot.

## 11. Verification Checklist
- [ ] Totals match a direct query.
- [ ] Readable at 360 px.
- [ ] Legible in grayscale and dark mode.
- [ ] Zero, one and huge values render.

## Gotchas
- **Truncated axis** exaggerates change.
- **Partial current day** looks like a drop; mark it.
- **Percent vs percentage points** are different.
- **Averages of averages** are wrong; aggregate from raw rows.
