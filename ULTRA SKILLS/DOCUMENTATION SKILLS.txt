# DOCUMENTATION SKILLS
Checked: 2026-12-26.

## Purpose
Write README files, setup guides and API references that a stranger can follow successfully. A verified result has commands that match the project and no secrets.

## Scope & Triggers
- **Use when:** README, installation, deployment notes, API docs, changelog, user guide.
- **Do NOT use when:** chat handover notes (PROJECT NOTE).

## 1. Non-Negotiable Guardrails
- Read the real project first: scripts, env names, routes.
- Never document features that do not exist.
- Environment variables by name with fake placeholder values only.
- State what was not verified.
- Update docs with the code change.

## 2. Types
| Type | Reader need |
|---|---|
| tutorial | learn by doing |
| how-to | finish a task |
| reference | look up facts |
| explanation | understand why |
Do not mix them in one section.

## 3. README Template
````markdown
# Project name
One sentence: what it does and for whom.

## Features
- ...

## Requirements
- Node 24 or newer

## Setup
```sh
npm install
cp .env.example .env
npm run dev
```

## Environment variables
| Name | Required | Description |
|---|---|---|
| VITE_API_URL | yes | Base URL of the API |

## Build and deploy
## Project structure
## Troubleshooting
## License
````

## 4. Phone-First Setup Guides
Number the steps, one command block each, show the expected output, give the Alpine `apk add` needs, and say which steps need a computer or cloud build.

## 5. API Reference Entry
````markdown
### Create order
`POST /api/v1/orders`
Auth: Bearer token
Body
| Field | Type | Required | Rules |
|---|---|---|---|
| items | array | yes | 1 to 50 |

Example
```sh
curl -X POST "$API_URL/api/v1/orders" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"items":[{"sku":"A1","qty":2}]}'
```
Responses: 201 created, 400 invalid, 401 unauthenticated, 409 duplicate
````
OpenAPI can generate reference pages; keep descriptions meaningful.

## 6. Changelog
```markdown
## 1.2.0 - 2026-12-26
### Added
### Changed
### Fixed
### Security
```

## 7. Code Comments
Explain why, constraints and surprises; not what the line obviously does. JSDoc or docstrings on public functions. Do not remove or add comments across a project unless asked.

## 8. User Guides
Task titles ("Add a product"), numbered steps, screenshots with alt text, plain language, what to do when it fails.

## 9. Writing Rules
Short sentences, present tense, "you", consistent terms, headings that can be scanned, links that resolve.

## 10. Verification Checklist
- [ ] Follow your own steps on a clean copy.
- [ ] Every script named exists in `package.json`.
- [ ] Every env name appears in code.
- [ ] No tokens or personal data in examples or screenshots.

## Gotchas
- **"Just run it":** missing prerequisites.
- **Stale screenshots:** fewer is better.
- **Placeholders that look real:** readers paste them.
- **Docs only in chat:** save them in the repo.
