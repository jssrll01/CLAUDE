# CAPACITOR SKILLS
Checked: 2026-12-26. Capacitor 8 is the established stable line; Capacitor 9 was due around the end of 2026. Run `npm view @capacitor/core version` before choosing.

## Purpose
Wrap a working web app in a native Android shell that feels like an app: native features, correct back handling, safe areas and cloud-built releases. A verified result works offline-aware on a real device with no web-only dead ends.

## Scope & Triggers
- **Use when:** turning a React/Vite/Vue/Svelte app into an APK with native features.
- **Do NOT use when:** a plain TWA of a live site is enough (APK PACKING), a fully native UI is wanted (FLUTTER, REACT NATIVE).

## 1. Non-Negotiable Guardrails
- Finish and test the web app first.
- All `@capacitor/*` packages share the same major.
- The web bundle is readable by anyone who has the APK; no secrets.
- Never ship `server.url` pointing to a dev machine, and never enable cleartext traffic in release.
- `appId` is permanent after publishing.
- Do not wrap a site you do not own or have permission to wrap.

## 2. Version Requirements
| Capacitor | Node | compile/target SDK | minSdk |
|---|---|---|---|
| 8 | 22+ | 36 | 24 |
| 9 (check release status) | 24+ | 37 | 26 |
Confirm in the official upgrade guide.

## 3. Add to a Vite App
```sh
npm install @capacitor/core
npm install -D @capacitor/cli
npx cap init "Shop" "com.example.shop" --web-dir=dist
npm install @capacitor/android
npm run build
npx cap add android
npx cap sync android
```
- Gradle builds do not run on Acode Alpine; build in GitHub Actions.
- After every web change: `npm run build` then `npx cap sync android`.

```ts
// capacitor.config.ts
import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.example.shop",
  appName: "Shop",
  webDir: "dist",
  plugins: { SplashScreen: { launchAutoHide: false } },
};
export default config;
```

## 4. Platform Detection and Fallbacks
```ts
import { Capacitor } from "@capacitor/core";
export const isNative = Capacitor.isNativePlatform();
```
Keep one adapter per feature so the web build still works.

## 5. Essential Plugins
| Need | Package |
|---|---|
| back button, deep links, app state | `@capacitor/app` |
| camera and gallery | `@capacitor/camera` |
| location | `@capacitor/geolocation` |
| push | `@capacitor/push-notifications` |
| local reminders | `@capacitor/local-notifications` |
| share sheet | `@capacitor/share` |
| files | `@capacitor/filesystem` |
| small settings | `@capacitor/preferences` (not for secrets) |
| network status | `@capacitor/network` |
| status bar, splash, keyboard, haptics | matching official packages |
| external pages, OAuth | `@capacitor/browser` |

## 6. Back Button
```ts
import { App } from "@capacitor/app";
App.addListener("backButton", ({ canGoBack }) => {
  if (closeTopOverlay()) return;
  if (canGoBack) window.history.back();
  else App.exitApp();
});
```

## 7. Startup, Safe Areas, Status Bar
```ts
import { SplashScreen } from "@capacitor/splash-screen";
await initApp();
await SplashScreen.hide();
```
```css
:root { --safe-bottom: var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)); }
.tabbar { padding-bottom: calc(0.5rem + var(--safe-bottom)); }
```
- Modern Android draws edge to edge; test top and bottom bars on real devices.
- Use `viewport-fit=cover`.

## 8. Permissions Example
```ts
import { Geolocation } from "@capacitor/geolocation";
export async function locate() {
  let status = await Geolocation.checkPermissions();
  if (status.location === "prompt") status = await Geolocation.requestPermissions();
  if (status.location !== "granted" && status.coarseLocation !== "granted") {
    return { ok: false, reason: "denied" };
  }
  const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000 });
  return { ok: true, coords: pos.coords };
}
```
Declare only needed permissions in `AndroidManifest.xml`.

## 9. Deep Links and OAuth
- Use verified App Links (`assetlinks.json`) rather than custom schemes for auth where possible.
- Many providers block sign-in inside WebViews: open the system browser and return by deep link, using PKCE.
```ts
App.addListener("appUrlOpen", ({ url }) => handleDeepLink(new URL(url)));
```
Validate host and path before acting.

## 10. Icons and Splash
```sh
npm install -D @capacitor/assets
npx capacitor-assets generate --android
```
Provide high resolution sources in `assets/`. The tool depends on native image libraries; run it in CI if it fails on the phone.

## 11. Cloud Build
```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with: { node-version: 24, cache: npm }
  - uses: actions/setup-java@v4
    with: { distribution: temurin, java-version: "21" }
  - run: npm ci
  - run: npm run build
  - run: npx cap sync android
  - run: chmod +x android/gradlew && cd android && ./gradlew assembleDebug
  - uses: actions/upload-artifact@v4
    with: { name: debug-apk, path: android/app/build/outputs/apk/debug/app-debug.apk }
```
Confirm JDK and action versions for the Capacitor major. Release signing follows APK DEV.

## 12. Verification Checklist
- [ ] Fresh install, upgrade install, offline launch.
- [ ] Back button from every screen and overlay.
- [ ] Permission grant, deny, permanent deny.
- [ ] Keyboard does not cover inputs.
- [ ] Release has no dev URL or debugging flags.

## Gotchas
- **White screen:** wrong `webDir`, absolute `base` path, or JS error; inspect with `chrome://inspect` on a computer.
- **Changes not showing:** forgot `cap sync`.
- **Plugin "not implemented":** installed but not synced.
- **CORS failures:** native WebView origin is `https://localhost` on Android; allow it on your API.
- **Service worker stale content:** bundled apps usually do not need one.
