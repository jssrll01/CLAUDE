# DESKTOP APPS SKILLS
Checked: 2026-12-26. Tauri 2 and Electron (45 announced 2026-10-21) are current lines; check versions in the project.

## Purpose
Package web apps as desktop software with a locked-down bridge, signed installers and safe updates. A verified result installs, updates and uninstalls cleanly on each target OS.

## Scope & Triggers
- **Use when:** Windows, macOS or Linux desktop apps, installers, tray, file access, auto update.
- **Do NOT use when:** a PWA meets the need, mobile apps (CAPACITOR, FLUTTER, REACT NATIVE).

## 1. Non-Negotiable Guardrails
- Desktop builds do not run in Acode on a phone; build in GitHub Actions.
- Expose narrow named commands, never a generic "run anything" bridge.
- Validate every argument on the privileged side.
- Never load remote content with privileged access.
- Updates are signed and served over HTTPS.
- Private signing keys live in CI secrets and an offline backup.

## 2. Choosing
| Factor | Tauri | Electron |
|---|---|---|
| backend | Rust | Node |
| engine | system WebView (varies by OS) | bundled Chromium |
| installer size | small | large |
| consistency | test each OS | very consistent |
| best for | light tools | Node-heavy apps, exact rendering |

## 3. Tauri 2 Setup
```sh
npm create tauri-app@latest
npm run tauri dev
npm run tauri build
```
```rust
// src-tauri/src/lib.rs
#[tauri::command]
fn save_note(app: tauri::AppHandle, text: String) -> Result<(), String> {
    use tauri::Manager;
    if text.len() > 100_000 { return Err("Note is too long".into()); }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("note.txt"), text).map_err(|e| e.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![save_note])
        .run(tauri::generate_context!())
        .expect("error while running app");
}
```
```ts
import { invoke } from "@tauri-apps/api/core";
await invoke("save_note", { text });
```
- Grant plugin access in `src-tauri/capabilities/*.json`, scoped per window.
- Set a strict CSP in `tauri.conf.json`.

## 4. Electron Secure Setup
```js
// main.js
import { app, BrowserWindow, ipcMain } from "electron";
import path from "node:path";

function createWindow() {
  const win = new BrowserWindow({
    width: 1000, height: 700,
    webPreferences: {
      preload: path.join(import.meta.dirname, "preload.cjs"),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.loadFile("dist/index.html");
}

ipcMain.handle("note:save", async (_e, text) => {
  if (typeof text !== "string" || text.length > 100000) throw new Error("Invalid note");
  await saveNote(text);
});
app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
```
```js
// preload.cjs
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("notes", { save: (text) => ipcRenderer.invoke("note:save", text) });
```
- Package with Electron Forge or electron-builder.
- Stay on a supported major; old ones miss Chromium security fixes.

## 5. Desktop Experience
- Remember window size and position; set a minimum size.
- Keyboard shortcuts and native menus.
- Single-instance lock.
- Native file dialogs; store data in the app data directory.
- Offline behavior and clear error messages.

## 6. Updates
- **Tauri:** updater plugin; generate a key pair, ship the public key, sign artifacts in CI, publish a JSON manifest.
- **Electron:** `autoUpdater` or `electron-updater`; macOS requires a signed app.
- Ask before restarting; never lose unsaved work.
- Keep a way to halt a bad release and ship a higher version.

## 7. Signing
| OS | Requirement |
|---|---|
| Windows | code signing certificate, or users see SmartScreen warnings |
| macOS | Developer ID signing plus notarization |
| Linux | checksums and signed packages |

## 8. CI Matrix
```yaml
strategy:
  fail-fast: false
  matrix:
    os: [ubuntu-latest, windows-latest, macos-latest]
runs-on: ${{ matrix.os }}
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with: { node-version: 24, cache: npm }
  - run: npm ci
  - run: npm run build
```
Tauri also needs the Rust toolchain and Linux system libraries; follow its prerequisites page.

## 9. Verification Checklist
- [ ] Install, launch, update from the previous version, uninstall.
- [ ] Renderer cannot reach Node or unrestricted files.
- [ ] External links open in the system browser only for allowed schemes.
- [ ] Data survives updates.

## Gotchas
- **Blank window in build:** absolute asset paths → relative `base`.
- **Looks different per OS (Tauri):** system WebView differences.
- **`require is not defined`:** correct; use the preload bridge.
- **Lost updater key:** installed apps cannot accept new updates.
