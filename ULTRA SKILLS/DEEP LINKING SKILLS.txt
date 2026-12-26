# DEEP LINKING SKILLS
Checked: 2026-12-26. Verify platform behavior on real devices; verification rules change between OS versions.

## Purpose
Make every link open the right screen, in the app when installed and on the web when not. A verified result survives cold start, signed-out users, bad input and the back button.

## Scope & Triggers
- **Use when:** App Links, Universal Links, TWA, URL routing, share buttons, receiving shared text or files.
- **Do NOT use when:** only styling a nav menu, or setting DNS records (DOMAIN & DNS).

## 1. Non-Negotiable Guardrails
- Every screen a link can reach must also have an https URL that works in a browser.
- Treat all link data as untrusted input. A link never proves who the user is.
- No tokens, passwords or personal data in URLs (they land in logs and history). One-time auth codes must be short lived and single use.
- A link never performs a destructive or paid action by itself; show a confirm screen.
- Redirect targets go through an allowlist.
- Prefer verified https links over custom schemes; any app can claim a scheme.

## 2. URL Design
| Good | Why |
|---|---|
| /products/123-blue-mug | id is stable, slug is readable |
| /orders/ord_8f2k | unguessable id, still check ownership |
| /search?q=mug&sort=price&page=2 | state survives refresh and sharing |
| /settings/notifications | hierarchy matches screens |
- Path = what it is. Query = how it is viewed. Hash = position in page.
- Never rename a public URL without a permanent redirect.

## 3. One Link Parser
Use the same parser for web routes, app links and notifications.
```js
const ROUTES = [
  { name: "product", re: /^\/products\/(\d{1,12})(?:-[a-z0-9-]*)?\/?$/ },
  { name: "order", re: /^\/orders\/(ord_[A-Za-z0-9]{4,32})\/?$/ },
  { name: "search", re: /^\/search\/?$/ },
  { name: "home", re: /^\/$/ },
];

export function parseLink(input, hosts = ["example.com", "www.example.com"]) {
  let url;
  try { url = new URL(input); } catch { return { name: "invalid" }; }
  if (url.protocol !== "https:" || !hosts.includes(url.hostname)) return { name: "invalid" };
  for (const { name, re } of ROUTES) {
    const m = url.pathname.match(re);
    if (m) return { name, id: m[1] ?? null, q: (url.searchParams.get("q") ?? "").slice(0, 100) };
  }
  return { name: "notFound" };
}

export function safeNext(next, fallback = "/") {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
```

## 4. Signed-Out and Cold Start
1. Parse the link before showing any screen.
2. If login is needed, keep the target: `/login?next=/orders/ord_8f2k`.
3. After login, go to `safeNext(next)`.
4. Build a back stack (order opens with the orders list behind it), so back does not close the app.
5. Missing or forbidden item: a clear screen with a way home, same message for both.

## 5. Android App Links (Capacitor, Expo, Flutter, native, TWA)
Intent filter:
```xml
<intent-filter android:autoVerify="true">
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="https" />
  <data android:host="example.com" />
</intent-filter>
```
`https://example.com/.well-known/assetlinks.json`:
```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.example.app",
    "sha256_cert_fingerprints": ["AA:BB:REPLACE_WITH_PLAY_APP_SIGNING_SHA256"]
  }
}]
```
- Status 200, `application/json`, no redirect, no login wall, not rewritten to index.html.
- Include the Play App Signing fingerprint and, for sideloaded builds, the upload or debug one.
- Android 15+ re-checks the file in the background (can take days); older versions check on install or update.

Test from a computer with adb:
```sh
adb shell pm verify-app-links --re-verify com.example.app
adb shell pm get-app-links com.example.app
adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://example.com/products/123"
```

## 6. iOS Universal Links
`https://example.com/.well-known/apple-app-site-association` (no extension, JSON, no redirect):
```json
{ "applinks": { "details": [ { "appIDs": ["TEAMID.com.example.app"], "components": [ { "/": "/products/*" }, { "/": "/orders/*" } ] } ] } }
```
Add the Associated Domains entitlement `applinks:example.com`. Test by tapping a link in Notes or Messages; typing it in Safari does not open the app.

## 7. Handling Links In The App
Capacitor:
```js
import { App } from "@capacitor/app";
App.addListener("appUrlOpen", ({ url }) => route(parseLink(url)));
const launch = await App.getLaunchUrl();
if (launch?.url) route(parseLink(launch.url));
```
- Handle both cold start and already running.
- Ignore the same URL delivered twice.
- Expo Router maps files to paths; React Navigation uses a `linking` config; Flutter uses `go_router`.
- Single page apps: the host must serve index.html for app routes but real files for `/.well-known/*`.

## 8. Sharing Out
```js
export async function share({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return "shared"; }
    catch (err) { if (err.name === "AbortError") return "cancelled"; }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
```
Call from a tap. Show "Link copied" for the fallback. Use a Lucide share icon.

## 9. Share Target (Receive Into A PWA)
Limited support (mainly Chromium on Android and desktop) and only after install.
```json
{
  "share_target": {
    "action": "/share",
    "method": "POST",
    "enctype": "multipart/form-data",
    "params": {
      "title": "title", "text": "text", "url": "url",
      "files": [{ "name": "photos", "accept": ["image/jpeg", "image/png", "image/webp"] }]
    }
  }
}
```
Service worker catches the POST:
```js
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.pathname !== "/share") return;
  event.respondWith((async () => {
    const form = await event.request.formData();
    const cache = await caches.open("shared");
    const files = form.getAll("photos").slice(0, 10);
    await Promise.all(files.map((f, i) => cache.put("/shared/" + i, new Response(f))));
    await cache.put("/shared/meta", Response.json({ text: form.get("text") ?? "", count: files.length }));
    return Response.redirect("/share-review", 303);
  })());
});
```
Android often puts the link inside `text`, so extract it. Show a review screen before saving.

## 10. Previews
Server-render `og:title`, `og:description`, `og:image` (absolute URL, about 1200x630). Private pages must not leak content in previews.

## 11. Verification Checklist
- [ ] Link works with app installed, not installed, closed, open, signed out.
- [ ] assetlinks and association files return raw JSON 200.
- [ ] `pm get-app-links` shows verified.
- [ ] `?next=https://evil.com` and `//evil.com` are rejected.
- [ ] Back button lands somewhere sensible.

## Gotchas
- **Opens browser after Play install:** Play signing fingerprint missing.
- **Works on wifi only once:** verification cached; reinstall to retest.
- **In-app browsers** (Messenger, Facebook) may not hand off; offer "Open in app" or "Open in browser".
- **Deferred deep link** (open the screen after install) is not automatic; on Android use the Play Install Referrer.
