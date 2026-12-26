# BROWSER EXTENSIONS SKILLS
Checked: 2026-12-26. Store policies and browser APIs change; verify before publishing.

## Purpose
Build Manifest V3 extensions with the fewest permissions, a sound service worker lifecycle and a clean store review. A verified result loads unpacked without errors and survives the worker being shut down.

## Scope & Triggers
- **Use when:** Chrome, Edge or Firefox extensions, content scripts, popups, side panels, store submission.
- **Do NOT use when:** ordinary web apps or PWAs.

## 1. Non-Negotiable Guardrails
- One narrow purpose per extension.
- Request only permissions that a shipped feature uses. Nothing "for later".
- No remotely hosted code, `eval` or remote scripts. All logic is in the package.
- No secrets in the package; anyone can unzip it.
- Page content and messages from content scripts are untrusted.
- Collect user data only with disclosure, consent and a privacy policy.

## 2. Standard Workflow
1. Write the single-purpose sentence.
2. List features, then the permission each needs.
3. Build manifest, worker, content script, UI.
4. Load unpacked and test, including after a worker restart.
5. Zip and submit.

## 3. Structure
```text
extension/
  manifest.json
  background.js
  content.js
  popup/popup.html popup.js popup.css
  options/
  icons/16.png 32.png 48.png 128.png
```

## 4. Manifest
```json
{
  "manifest_version": 3,
  "name": "Page Notes",
  "version": "1.0.0",
  "description": "Save a short note for the page you are on.",
  "permissions": ["storage", "activeTab", "scripting", "contextMenus"],
  "background": { "service_worker": "background.js", "type": "module" },
  "action": { "default_popup": "popup/popup.html" },
  "icons": { "16": "icons/16.png", "48": "icons/48.png", "128": "icons/128.png" }
}
```
| Need | Choose |
|---|---|
| act on the current tab after a click | `activeTab` |
| run on specific sites always | narrow `host_permissions` |
| a site the user picks later | `optional_host_permissions` + `chrome.permissions.request` |
| block or rewrite requests | `declarativeNetRequest` |

Avoid `<all_urls>` unless the purpose truly requires it.

## 5. Service Worker Lifecycle
- The worker stops when idle. Global variables disappear.
- Register all listeners at the top level, synchronously.
- Persist state in `chrome.storage`; schedule with `chrome.alarms`, not `setInterval`.
- No DOM; use an offscreen document when one is required.
```js
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "save-note", title: "Save selection", contexts: ["selection"] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "save-note" || !tab?.url) return;
  const { notes = {} } = await chrome.storage.local.get("notes");
  notes[tab.url] = info.selectionText.slice(0, 2000);
  await chrome.storage.local.set({ notes });
});
```

## 6. Messaging
```js
// popup.js
const reply = await chrome.runtime.sendMessage({ type: "note:get", url });

// background.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;
  if (msg?.type === "note:get" && typeof msg.url === "string") {
    getNote(msg.url).then((note) => sendResponse({ ok: true, note }))
      .catch(() => sendResponse({ ok: false }));
    return true; // keeps the channel open for the async reply
  }
});
```
- Never accept a URL from a content script and fetch it blindly.

## 7. Content Scripts
```js
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
```
- They run in an isolated world; isolate injected UI in a Shadow DOM.
- Use `textContent`, never `innerHTML` with page data.
- Single-page sites change without reload: watch with a throttled `MutationObserver`.
- Cannot run on browser internal pages or the web store.

## 8. UI
- Popup width about 320 to 400px; it closes on focus loss, so save as the user types.
- No inline scripts in extension pages (CSP).
- Provide options page, empty state and error state.

## 9. Cross-Browser
- Firefox supports `browser.*` promises and differs in background setup and `browser_specific_settings.gecko.id`.
- Test each target; do not assume parity.

## 10. Publishing
1. Developer account with one-time registration fee.
2. Zip the folder contents (manifest at the root), no source maps or secrets.
3. Listing: single purpose, description, 128px icon, screenshots (1280x800 or 640x400).
4. Privacy tab: justify every permission, declare data use, privacy policy URL.
5. Give test steps and accounts to reviewers.
6. Raise `version` for each upload.

## 11. Testing and Verification
- `chrome://extensions` → Developer mode → Load unpacked (desktop). Phone Chrome does not load extensions; say so.
- [ ] No errors in the worker, popup and page consoles.
- [ ] Works after stopping the worker.
- [ ] Each permission maps to a feature.
- [ ] No remote code.

## Gotchas
- **State lost:** kept in a global → storage.
- **"Could not establish connection":** no listener in that tab → inject first.
- **Async reply empty:** forgot `return true`.
- **Rejected for broad hosts:** narrow them or use `activeTab`.
- **Permission change disables extension for users:** new warnings need re-approval; prefer optional permissions.
