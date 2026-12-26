# VITE SKILLS
Checked: 2026-12-26. Current line is Vite 8 (Rolldown + Oxc). Node 20.19+ or 22.12+; prefer a supported LTS.

## Purpose
Configure fast, reproducible Vite projects: clean aliases, safe environment variables, a sensible dev server and lean production chunks. A verified result builds without warnings you cannot explain and ships no secrets.

## Scope & Triggers
- **Use when:** `vite.config`, env variables, aliases, proxy, build errors, bundle size, upgrades, library mode.
- **Do NOT use when:** Next.js (NEXTJS), runtime performance in the browser (PERFORMANCE OPTIMIZATION), service worker strategy (SEO PWA CODE QUALITY).

## 1. Non-Negotiable Guardrails
- Every `VITE_` variable is public. Secrets never use that prefix.
- Never commit `.env*` files with real values; commit `.env.example`.
- Do not open the dev server to a network you do not trust, and never set `server.allowedHosts: true`.
- Do not use `vite preview` as a production server.
- Keep Vite patched; dev-server file access bugs have been fixed several times.

## 2. Standard Workflow
1. `node -v` and read `package.json`.
2. Scaffold or inspect config.
3. Set env variables and aliases.
4. Develop, then `npm run build` and `npm run preview`.
5. Inspect chunk sizes and fix the largest first.

## 3. Scaffold
```sh
npm create vite@latest my-app -- --template react-ts
cd my-app && npm install && npm run dev
```

## 4. Reference Config
```ts
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": { target: env.API_PROXY_TARGET || "http://127.0.0.1:8787", changeOrigin: true },
      },
    },
    build: { sourcemap: false, chunkSizeWarningLimit: 500 },
  };
});
```
- The config file does not read `.env` automatically into `process.env`; use `loadEnv`.
- Subfolder hosting (GitHub Pages project site): set `base: "/repo-name/"`.

## 5. Aliases
- Option A: `resolve.alias` as above, plus matching `tsconfig` paths.
- Option B (Vite 8): `resolve: { tsconfigPaths: true }` reads `paths` from tsconfig.
```json
{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }
```

## 6. Environment Variables
| File | Loaded |
|---|---|
| `.env` | always |
| `.env.local` | always, not committed |
| `.env.[mode]` | that mode |
| `.env.[mode].local` | that mode, not committed |

```ts
const url = import.meta.env.VITE_API_URL;
if (!url) throw new Error("VITE_API_URL is missing");
```
```ts
// src/vite-env.d.ts
/// <reference types="vite/client" />
interface ImportMetaEnv { readonly VITE_API_URL: string }
interface ImportMeta { readonly env: ImportMetaEnv }
```
- Values are replaced at build time. Changing them needs a rebuild.
- Built-ins: `import.meta.env.MODE`, `DEV`, `PROD`, `BASE_URL`.
- Restart the dev server after editing env files.

## 7. Code Splitting
1. Lazy load routes first:
```ts
const Reports = lazy(() => import("./pages/Reports"));
```
2. Lazy load heavy features (charts, editors, maps, PDF) on demand.
3. Only then group vendor chunks. Vite 8 uses Rolldown options:
```ts
build: {
  rolldownOptions: {
    output: {
      codeSplitting: {
        groups: [
          { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          { name: "charts", test: /node_modules[\\/](recharts|d3-[^\\/]+)[\\/]/ },
        ],
      },
    },
  },
},
```
- Old `manualChunks` object form is gone and the function form is deprecated in Vite 8. On Vite 7 and older use `build.rollupOptions.output.manualChunks`.

## 8. Assets
- Import assets so they get hashed: `import logo from "./logo.svg";`
- `public/` is copied as is; reference with `/file.png`; use for `robots.txt`, manifest, fixed-name icons.
- Dynamic set of files:
```ts
const images = import.meta.glob("./gallery/*.webp", { eager: true, query: "?url", import: "default" });
```
- Workers: `new Worker(new URL("./job.ts", import.meta.url), { type: "module" })`.

## 9. TypeScript and Quality
- Vite strips types without checking them. Use `"build": "tsc -b && vite build"`.
- Add scripts: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`.
- Vitest shares the Vite config and aliases.

## 10. Upgrading to 8
1. Commit or back up.
2. Check plugin compatibility.
3. Update Vite and framework plugins together.
4. Build; review warnings about `esbuild` or `rollupOptions` (auto-converted for now) and rename them.
5. Smoke test the preview build, especially dynamic imports and CommonJS dependencies.

## 11. Deployment
- Output is `dist/`. Static hosts need an SPA fallback to `index.html`.
- Cache `assets/*` for a long time and `index.html` not at all.
- After a new deploy old chunks may be gone:
```ts
window.addEventListener("vite:preloadError", () => window.location.reload());
```
Guard against reload loops with a session flag.

## 12. Phone / Alpine Notes
- Native packages need musl builds. On "Cannot find module @rolldown/binding-..." remove `node_modules` and reinstall; if a lockfile from another OS is the cause, ask before deleting it.
- View the dev server on the same phone at `http://localhost:5173`; use `--host` only on a trusted Wi-Fi.
- Projects on shared storage can fail on symlinks; keep them in the Alpine home folder.

## 13. Verification Checklist
- [ ] `npm run build` clean; `npm run preview` works on a deep link.
- [ ] `grep -rniE "service_role|sb_secret_|sk_live" dist` returns nothing.
- [ ] Largest chunk is justified.
- [ ] `.env` is ignored by git.

## Gotchas
- **Blank page after deploy:** wrong `base` → set it for the host path.
- **`process is not defined`:** Node habit in browser code → `import.meta.env`.
- **Alias works in editor, fails in build:** tsconfig only → add the Vite side.
- **Refresh gives 404:** missing SPA rewrite.
- **Stale dependency cache:** `rm -rf node_modules/.vite` then restart.
