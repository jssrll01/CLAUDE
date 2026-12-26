# QR AND BARCODE SKILLS
Checked: 2026-12-26. Verify browser support for the scanning API on target devices.

## Purpose
Generate codes that scan reliably and scan them with honest camera permission handling. A verified result treats scanned text as untrusted and works when the camera is denied.

## Scope & Triggers
- **Use when:** QR links, tickets, menus, product barcodes, camera scanning.
- **Do NOT use when:** building payment QR Ph payloads by hand; use the bank or gateway (PAYMENTS PH).

## 1. Non-Negotiable Guardrails
- Ask for the camera only after the user taps Scan.
- Stop all camera tracks when leaving.
- Offer manual entry and, where useful, image upload.
- Never auto-open a scanned URL; show it and confirm.
- A code is not proof of identity or payment; verify on the server.
- No secrets or personal data inside public codes.

## 2. Generate
```sh
npm install qrcode jsbarcode
```
```js
import QRCode from "qrcode";
export const qrSvg = (text) => QRCode.toString(text, { type: "svg", errorCorrectionLevel: "M", margin: 4 });
```
- Dark modules on light background, even in dark mode.
- Keep the quiet zone (4 modules).
- Short payloads scan better.
- Print at least about 2 cm square for close scanning; test the printed size.
- A logo in the middle needs level H and testing.

## 3. Barcodes
| Format | Use |
|---|---|
| EAN-13 / UPC-A | retail products with assigned numbers (from GS1) |
| Code 128 | internal SKUs, receipts |
| QR | links, tickets, richer text |
```js
export function ean13CheckDigit(first12) {
  if (!/^\d{12}$/.test(first12)) return null;
  const sum = [...first12].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}
```
Do not invent numbers in the GS1 space for retail; use internal codes.

## 4. Camera Scanning
`BarcodeDetector` is not supported everywhere (notably missing in several browsers, including iOS Safari), so use a ponyfill.
```sh
npm install barcode-detector
```
```js
import { BarcodeDetector } from "barcode-detector/ponyfill";

export async function startScan(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  let running = true;
  const stop = () => { running = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  try {
    video.srcObject = stream;
    video.setAttribute("playsinline", "");
    await video.play();
    const detector = new BarcodeDetector({ formats: ["qr_code", "ean_13", "code_128"] });
    const tick = async () => {
      if (!running) return;
      try {
        const [hit] = await detector.detect(video);
        if (hit && running) { stop(); onCode(hit.rawValue); return; }
      } catch { /* frame not ready */ }
      setTimeout(tick, 150);
    };
    tick();
  } catch (err) {
    stop();
    throw err;
  }
  return stop;
}
```
- The ponyfill may load a WebAssembly file from a CDN by default; configure self-hosting for offline apps.
- Needs HTTPS or localhost.

## 5. Permission and Errors
| Error name | Meaning | Offer |
|---|---|---|
| NotAllowedError | denied | how to enable, manual entry |
| NotFoundError | no camera | upload or type |
| NotReadableError | camera busy | close other apps, retry |

## 6. Handling Results
```js
export function classify(text) {
  if (text.length > 2000) return { type: "invalid" };
  try {
    const url = new URL(text);
    if (url.protocol === "https:" || url.protocol === "http:") return { type: "url", host: url.hostname, value: url.href };
    return { type: "text", value: text };
  } catch { return { type: "text", value: text }; }
}
```
Show the host before opening. Debounce repeated reads.

## 7. Tickets and Check-In
Code holds a random unguessable id; server marks it used atomically:
```sql
update tickets set used_at = now()
where code = $1 and used_at is null
returning id;
```

## 8. Scanner UX
Framing guide, torch button where supported, sound or vibration plus text on success, keyboard-wedge scanners type into a focused field.

## 9. Native Apps
Capacitor, Expo and Flutter have scanner plugins; some code scanners need no camera permission.

## 10. Verification Checklist
- [ ] Real printed codes scan on a mid-range phone.
- [ ] Camera light turns off after scan and on leaving.
- [ ] Denied permission path works.
- [ ] Reused ticket refused.

## Gotchas
- **Inverted QR in dark mode:** many scanners fail.
- **Video black on iOS:** missing `playsinline`.
- **Leading zero lost:** store codes as text.
- **Screen glare:** raise brightness guidance.
