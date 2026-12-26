# CSV AND EXCEL SKILLS
Checked: 2026-12-26.

## Purpose
Import and export spreadsheet data without corrupting it, running hidden formulas or half-saving a file. A verified result round-trips text, numbers and dates exactly and reports every bad row.

## Scope & Triggers
- **Use when:** CSV or XLSX import, export, bulk upload, report download, "Excel shows weird characters".
- **Do NOT use when:** database backup and restore (database files), PDF reports.

## 1. Non-Negotiable Guardrails
- Treat every uploaded file as hostile: cap size, rows and columns.
- Never split CSV with `split(",")`; use a real parser.
- Neutralize formula injection on export.
- Validate all rows before writing; show a preview.
- Keep IDs, phone numbers, barcodes and account-like values as text.
- Exports respect the same permissions as the screen.

## 2. Import Workflow
1. Check extension, size and content.
2. Parse in a worker or stream for large files.
3. Map columns; let the user correct the mapping.
4. Validate and normalize each row.
5. Preview: new, updated, unchanged, rejected.
6. Confirm, then write in one transaction or in logged batches.
7. Give a downloadable error file with row numbers.

## 3. Parsing
```js
import Papa from "papaparse";

export function parseCsv(file) {
  return new Promise((resolve, reject) => {
    if (file.size > 5 * 1024 * 1024) return reject(new Error("File is over 5 MB"));
    Papa.parse(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.replace(/^\uFEFF/, "").trim().toLowerCase(),
      complete: (r) => resolve(r),
      error: reject,
    });
  });
}
```
- Leave `dynamicTyping` off; it destroys leading zeros.
- Python: `csv.DictReader(open(path, newline="", encoding="utf-8-sig"))`.

## 4. Validation
```js
import { z } from "zod";
const Row = z.object({
  sku: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(120),
  price: z.string().trim().regex(/^\d{1,7}(\.\d{1,2})?$/, "Use a number like 120.50"),
  qty: z.string().trim().regex(/^\d{1,6}$/, "Use a whole number"),
});

export function toCentavos(text) {
  const [whole, frac = ""] = text.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0").slice(0, 2));
}

export function validate(rows) {
  const good = [], bad = [], seen = new Set();
  rows.forEach((raw, i) => {
    const r = Row.safeParse(raw);
    const line = i + 2;
    if (!r.success) bad.push({ line, errors: r.error.issues.map((e) => `${e.path[0]}: ${e.message}`) });
    else if (seen.has(r.data.sku)) bad.push({ line, errors: ["sku: duplicate in file"] });
    else { seen.add(r.data.sku); good.push({ ...r.data, priceCentavos: toCentavos(r.data.price), qty: Number(r.data.qty) }); }
  });
  return { good, bad };
}
```

## 5. Safe Export
```js
export function csvCell(value) {
  if (value == null) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, columns) {
  const head = columns.map((c) => csvCell(c.label)).join(",");
  const body = rows.map((r) => columns.map((c) => csvCell(r[c.key])).join(","));
  return "\uFEFF" + [head, ...body].join("\r\n");
}

export function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
```
- The BOM makes Excel read `₱` and `ñ` correctly.
- Real negative numbers stay numbers; only risky strings are prefixed.

## 6. XLSX
- Write with `exceljs`, or SheetJS from its official distribution.
- The `xlsx` package on the public npm registry is stuck at 0.18.5 with known vulnerabilities; do not parse uploads with it.
```js
import ExcelJS from "exceljs";
export async function buildWorkbook(rows) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sales", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Date", key: "date", width: 14, style: { numFmt: "yyyy-mm-dd" } },
    { header: "Item", key: "item", width: 30 },
    { header: "Amount", key: "amount", width: 14, style: { numFmt: '"₱"#,##0.00' } },
  ];
  ws.addRows(rows);
  ws.getRow(1).font = { bold: true };
  return wb.xlsx.writeBuffer();
}
```
- An XLSX is a zip: cap the upload and expanded size.
- Excel dates have no time zone; write the intended local date.

## 7. Large Data
Stream on the server, page the query, run long exports as background jobs with a temporary authorized link.

## 8. Verification Checklist
- [ ] Commas, quotes, newlines, `ñ`, `₱` and leading zeros survive a round trip.
- [ ] `=1+1` in a name opens as text.
- [ ] Bad rows are reported by line; nothing partial without notice.
- [ ] Re-importing the same file does not duplicate.

## Gotchas
- **`09171234567` became `9.17E+09`:** opened by Excel as a number → XLSX with text cells.
- **Semicolon delimiter:** some locales use `;` → let the parser detect.
- **Day and month swapped:** require `YYYY-MM-DD`.
- **Headers not matching:** BOM or extra spaces.
