# Skill Library

An unofficial personal project to browse, search, copy and download my skill files and prompts.
Not affiliated with or endorsed by Anthropic.

Stack: React, Vite, TypeScript. No backend.

- Install: `npm install --no-bin-links`
- Run: `npm run dev`, then open http://localhost:5173/CLAUDE/
- Build: `npm run build`
- Deploy: push to GitHub. The workflow publishes to GitHub Pages.

The build indexes `.txt` and `.md` files from the four library folders, and publishes the
highest-numbered zip from `ULTRA SKILLS/SKILLS ZIP VERSIONS`. It stops if it finds a common
API key format. No environment variables are needed.
