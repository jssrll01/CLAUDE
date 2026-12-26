# FILE HANDLING SKILLS
Checked: 2026-12-26. Verify storage limits for the current plan.

## Purpose
Upload, preview, compress and download files safely on phones and desktops. A verified result rejects bad files on the server, shows progress and keeps private files private.

## Scope & Triggers
- **Use when:** attachments, profile photos, documents, exports, imports.
- **Do NOT use when:** only optimizing the site's own images (IMAGE OPTIMIZATION).

## 1. Non-Negotiable Guardrails
- Server enforces size, type and ownership. `accept` and client checks are not security.
- Check file content (signature), not only name or MIME type.
- Never use the user's file name as the storage path.
- Private by default; serve through short-lived signed URLs.
- Never render uploaded HTML or SVG from your app's origin.
- Strip location metadata from public photos.

## 2. Limits
State them before picking: "JPG, PNG or PDF, up to 10 MB". Supabase free plan caps a file at 50 MB; bucket limits can be lower.

## 3. Picker
A custom button that opens a hidden real input keeps the native file access while matching the design.
```html
<input id="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple hidden>
<button type="button" id="pick">Choose files</button>
```
```js
pick.onclick = () => file.click();
file.onchange = () => { handle([...file.files]); file.value = ""; };
```
Drag and drop is an extra, never the only way. `capture="environment"` opens the camera on many phones.

## 4. Validate
```js
export function sniff(bytes) {
  const at = (i, ...sig) => sig.every((b, j) => bytes[i + j] === b);
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  return null;
}

export function safeName(name) {
  const clean = String(name).normalize("NFC").replace(/[^\p{L}\p{N}._ -]/gu, "").replace(/\s+/g, " ").replace(/^[. ]+/, "");
  return clean.slice(-100) || "file";
}

export function formatBytes(n) {
  if (n < 1024) return n + " B";
  const units = ["KB", "MB", "GB"];
  let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < units.length - 1);
  return n.toFixed(n < 10 ? 1 : 0) + " " + units[i];
}
```
Client: `sniff(new Uint8Array(await file.slice(0, 16).arrayBuffer()))`. Repeat on the server. A valid signature does not prove a file is harmless; scan documents from strangers.

## 5. Preview
```js
const url = URL.createObjectURL(file);
img.src = url;
img.onload = () => URL.revokeObjectURL(url);
```
Use `textContent` for names. PDFs: link to open, or PDF.js; inline PDF viewing is weak on Android browsers.

## 6. Compress Before Upload
```js
export async function compressImage(file, max = 1600, quality = 0.8) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/webp", quality));
  return blob && blob.size < file.size ? blob : file;
}
```
Canvas re-encoding drops EXIF and flattens animation. Browsers that cannot encode WebP return PNG, so read `blob.type`. HEIC may not decode; show a clear message. Keep originals for documents and proofs of payment.

## 7. Upload With Progress
`fetch` has no dependable upload progress, so use XHR or the storage SDK's resumable upload.
```js
export function putWithProgress(url, blob, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", blob.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error("Upload failed " + xhr.status)));
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(blob);
  });
}
```
Per file: progress, cancel, retry. Large files on mobile data: resumable (TUS).

## 8. Supabase Storage
```js
const path = `${user.id}/${crypto.randomUUID()}.webp`;
const { error } = await supabase.storage.from("uploads").upload(path, blob, { contentType: blob.type, upsert: false });
const { data } = await supabase.storage.from("uploads").createSignedUrl(path, 300);
```
```sql
create policy "own uploads insert" on storage.objects for insert to authenticated
with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own uploads read" on storage.objects for select to authenticated
using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
```
Set allowed MIME types and size limit on the bucket. Delete the file when its record is deleted.

## 9. Download
```js
export function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = safeName(name);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
```
Server: `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`. In Android WebViews and Capacitor the link download often does nothing; use the Filesystem and Share plugins.

## 10. Verification Checklist
- [ ] Renamed .exe as .jpg is rejected by the server.
- [ ] Over-limit file gets a clear message.
- [ ] Cancel and retry work on slow mobile data.
- [ ] Another user cannot open the file.
- [ ] Portrait photo is upright.

## Gotchas
- **Same file not re-selectable:** reset `input.value`.
- **Base64 uploads** are about a third larger; send binary.
- **Serverless body limits** are small; upload straight to storage.
- **Memory crashes** with huge photos on cheap phones; process one at a time.
