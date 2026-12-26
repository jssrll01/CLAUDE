# PDF GENERATION SKILLS
Checked: 2026-12-26. Use a patched library version and verify official tax rules separately.

## Purpose
Produce receipts, reports and certificates that look right, print correctly and show the peso sign. A verified result is rendered and visually checked with short and long data.

## Scope & Triggers
- **Use when:** downloadable or printable receipts, statements, reports, tickets, certificates.
- **Do NOT use when:** a web page print view is enough, or an editable file is needed (CSV AND EXCEL, or a Word document).

## 1. Non-Negotiable Guardrails
- Totals and official documents are built from server data, never from values the browser sent.
- A generated PDF is not a BIR official receipt or invoice by itself; do not label it official unless the business is registered to issue it.
- Never pass untrusted input into PDF JavaScript, annotations or HTML rendering.
- jsPDF: 4.2.1 or newer (older versions have injection and denial of service flaws).
- Private documents use signed, expiring access.
- Sequential numbers come from the database, not the client.

## 2. Choose
| Need | Tool |
|---|---|
| simple page the user prints or saves | HTML + print CSS |
| exact layout in browser or Node | pdf-lib, or jsPDF + autoTable |
| React components | @react-pdf/renderer |
| pixel faithful HTML on a server | Playwright `page.pdf()` |
| Python | ReportLab |

## 3. Print CSS
```css
@page { size: A4; margin: 14mm; }
@media print {
  nav, button, .no-print { display: none !important; }
  body { background: #fff; color: #000; }
  thead { display: table-header-group; }
  tr, .keep { break-inside: avoid; }
}
```

## 4. Money and Totals
```js
export function receiptTotals(items, discountCentavos = 0) {
  const subtotal = items.reduce((s, i) => s + i.qty * i.priceCentavos, 0);
  const discount = Math.min(Math.max(0, discountCentavos), subtotal);
  return { subtotal, discount, total: subtotal - discount };
}

export const peso = (c) => "\u20b1" + (c / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const docNumber = (prefix, year, n) => `${prefix}-${year}-${String(n).padStart(6, "0")}`;

export function wrapText(text, maxWidth, measure) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? line + " " + word : word;
    if (measure(next) <= maxWidth) { line = next; continue; }
    if (line) lines.push(line);
    line = word;
    while (measure(line) > maxWidth && line.length > 1) {
      let i = line.length - 1;
      while (i > 1 && measure(line.slice(0, i)) > maxWidth) i--;
      lines.push(line.slice(0, i));
      line = line.slice(i);
    }
  }
  if (line) lines.push(line);
  return lines;
}
```
```sql
create sequence if not exists receipt_seq;
select nextval('receipt_seq');
```
Sequences can skip numbers after rollbacks. If numbers must have no gaps, use a locked counter row inside the same transaction, and never reuse a voided number.

## 5. Fonts and The Peso Sign
The 14 built-in PDF fonts cannot show the peso sign and many other characters. Embed a TTF that has it (for example Noto Sans, under its license) and confirm it in the output.

## 6. pdf-lib Receipt
```sh
npm install pdf-lib @pdf-lib/fontkit
```
```js
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

export async function receiptPdf({ number, items, discount }, fontBytes) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  let page = pdf.addPage([595.28, 841.89]);
  let y = 800;
  const draw = (text, x, size = 11) => page.drawText(text, { x, y, size, font, color: rgb(0, 0, 0) });
  const right = (text, edge, size = 11) => draw(text, edge - font.widthOfTextAtSize(text, size), size);
  const down = (h = 16) => { y -= h; if (y < 60) { page = pdf.addPage([595.28, 841.89]); y = 800; } };

  draw("Receipt " + number, 40, 16); down(28);
  for (const item of items) {
    const lines = wrapText(`${item.qty} x ${item.name}`, 380, (s) => font.widthOfTextAtSize(s, 11));
    lines.forEach((line, i) => {
      draw(line, 40);
      if (i === 0) right(peso(item.qty * item.priceCentavos), 555);
      down();
    });
  }
  const t = receiptTotals(items, discount);
  down(8);
  if (t.discount) { draw("Discount", 40); right("-" + peso(t.discount), 555); down(); }
  draw("Total", 40, 13); right(peso(t.total), 555, 13);
  pdf.setTitle("Receipt " + number);
  return pdf.save();
}
```

## 7. Certificates
Landscape page `[841.89, 595.28]`, background art at print resolution, center by measuring text width, shrink font for long names, add a verification code or QR linking to a server check page. A certificate without verification is only decoration.

## 8. Server Generation (Playwright)
```js
const page = await browser.newPage({ javaScriptEnabled: false });
await page.route("**/*", (route) => route.abort());
await page.setContent(html, { waitUntil: "load" });
const pdf = await page.pdf({ format: "A4", printBackground: true, margin: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" } });
await page.close();
```
Escape all data in `html`. Network is blocked to stop server-side requests, so inline fonts and images as data URLs. Serverless and Alpine need a compatible Chromium.

## 9. Delivery
```js
const bytes = await receiptPdf(data, fontBytes);
downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${data.number}.pdf`);
```
See FILE HANDLING for `downloadBlob`. In WebView apps use Filesystem and Share plugins. Thermal printers (58 or 80 mm) need a narrow layout or ESC/POS, not A4.

## 10. Accessibility
Set the title; most hand-drawn PDFs are not tagged, so also provide an HTML version of important content.

## 11. Verification Checklist
- [ ] Open the file and look at every page.
- [ ] Peso sign, ñ and long names render.
- [ ] 1 item and 100 items paginate.
- [ ] Totals equal the database.
- [ ] Printed once on the real paper size.

## Gotchas
- **Blank boxes:** font lacks the glyph.
- **Screenshot PDFs** (html2canvas) are blurry, large and not selectable.
- **y axis starts at the bottom** in pdf-lib.
- **Huge files:** subset fonts and compress images.
