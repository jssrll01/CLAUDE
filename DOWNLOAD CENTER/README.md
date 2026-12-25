# Claude Skills Download Center

Static Vite + React page listing every versioned ZIP in this repository.

## Release a new version
1. Add the ZIP anywhere in the repository (outside this folder), with the version in its name, e.g. `ULTRA_SKILLS_V1.3.0.zip`.
2. Optionally add a date and notes for that filename in `releases.json`.
3. Push to `main`. Size, checksum, contents and "latest" are worked out during the build.

## Run locally
`npm ci`, then `npm run dev`, `npm test` or `npm run build`.

## Deploy
In the repository: Settings → Pages → Source → **GitHub Actions**.
The workflow publishes this app plus the ZIPs at their original relative paths. If Pages currently
serves other files from this repository, they will no longer be published once you switch.
