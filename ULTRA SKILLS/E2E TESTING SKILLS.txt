# E2E TESTING SKILLS

## Purpose
Prove that real user flows work in a real browser, automatically, on every push. Tests are written in Acode and run in GitHub Actions. A task is done when the workflow is green and the test would fail if the feature broke.

## Scope & Triggers
- **Use when:** adding Playwright, testing signup, login, checkout or CRUD flows, fixing flaky tests, blocking bad releases.
- **Do NOT use when:** testing single functions (unit tests) or manual visual checks (BROWSER QA & TESTING).

## 1. Non-Negotiable Guardrails
- Never run tests that create or delete data against production.
- Use dedicated test accounts. Store their passwords only in GitHub Secrets.
- Never commit `.auth/`, `.env`, traces or reports.
- Never use real payment keys or send real email or SMS from tests.
- Do not install Playwright browsers inside Acode Alpine. Run them in GitHub Actions.
- Never make a failing test pass by deleting assertions, adding long sleeps or skipping it silently.

## 2. What to Test First
1. Signup, login, logout.
2. The flow that makes money or holds the main value.
3. Create, edit, delete of the main record.
4. Permission check: a normal user cannot open admin pages.
5. One mobile viewport pass of the above.

Keep the set small. A few dependable tests beat many fragile ones.

## 3. Setup
Add `@playwright/test` as a dev dependency without downloading browsers on the phone:

```sh
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install -D @playwright/test
```

Add to `.gitignore`:

```text
test-results/
playwright-report/
.auth/
```

`playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["html", { open: "never" }], ["list"]],
  use: {
    baseURL: remote || "http://localhost:4173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: remote
    ? undefined
    : { command: "npm run build && npm run preview -- --port 4173", url: "http://localhost:4173", reuseExistingServer: !process.env.CI },
});
```

## 4. Writing Tests
Structure: arrange, act, assert. One behavior per test. Each test must pass alone and in any order.

```ts
import { test, expect } from "@playwright/test";

test("user can add a task", async ({ page }) => {
  const title = `Buy rice ${Date.now()}`;
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
});
```

### Locator priority
1. `getByRole` with name
2. `getByLabel`
3. `getByPlaceholder` or `getByText`
4. `getByTestId` (`data-testid`)
5. CSS selectors only as a last resort

If `getByRole` or `getByLabel` cannot find an element, the page likely has an accessibility problem. Fix the markup.

### Waiting
- Assertions like `await expect(locator).toBeVisible()` retry on their own.
- Never use `page.waitForTimeout()` in committed tests.
- Wait for a result the user can see: a heading, a URL, a toast.
- For a specific request, start waiting before the click:

```ts
const saved = page.waitForResponse((r) => r.url().includes("/api/tasks") && r.status() === 201);
await page.getByRole("button", { name: "Save" }).click();
await saved;
```

## 5. Login Once, Reuse It
`e2e/auth.setup.ts`:

```ts
import { test as setup, expect } from "@playwright/test";

setup("sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.E2E_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.context().storageState({ path: ".auth/user.json" });
});
```

Then use two projects in the config:

```ts
projects: [
  { name: "setup", testMatch: /auth\.setup\.ts/ },
  { name: "mobile", dependencies: ["setup"], use: { ...devices["Pixel 7"], storageState: ".auth/user.json" } },
],
```

For logged-out tests: `test.use({ storageState: { cookies: [], origins: [] } });`

## 6. Errors, Mocks and Edge Cases
```ts
test("shows a message when saving fails", async ({ page }) => {
  await page.route("**/api/tasks", (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 500 }) : route.continue()
  );
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill("Test");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});
```
- Mock third parties (payments, maps, email). Keep your own backend real in the main flows.
- Also test empty state, invalid input, double click on submit, and refresh after save.

## 7. GitHub Actions
`.github/workflows/e2e.yml`:

```yaml
name: E2E
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test
        env:
          CI: true
          E2E_EMAIL: ${{ secrets.E2E_EMAIL }}
          E2E_PASSWORD: ${{ secrets.E2E_PASSWORD }}
      - uses: actions/upload-artifact@v7
        if: ${{ !cancelled() }}
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7
```

- Add secrets in GitHub: Settings, Secrets and variables, Actions.
- Pull requests from forks do not receive secrets.
- Reports and traces can contain test data and session details. Keep retention short, especially on public repos.
- The preview build needs its public `VITE_*` values. Add them to the job `env`, pointing to a test backend.

## 8. Reading a Failure (lesson)
1. Open the failed run and read the first failing test name and error line.
2. Download the `playwright-report` artifact.
3. Open the screenshot and trace: find the last step that matched expectations.
4. Decide which is wrong: app, test, or environment (missing secret, cold server, old data).
5. Fix the cause, push, confirm green.

## 9. Fixing Flaky Tests
| Symptom | Likely cause | Fix |
|---|---|---|
| Passes on retry | Acting before UI is ready | Assert the ready state first |
| Fails only in CI | Slower machine or missing env | Web-first assertions, check secrets |
| Fails after other tests | Shared data | Unique data and cleanup per test |
| "strict mode violation" | Locator matches many | Narrow with name or `filter` |
| Date failures | Timezone differs | Set `timezoneId: "Asia/Manila"` in `use` |

## 10. Verification Checklist
- [ ] Test fails when the feature is deliberately broken.
- [ ] Passes several CI runs without retries.
- [ ] No fixed sleeps, no `test.only`.
- [ ] No secrets in code, logs or artifacts.
- [ ] Test data is separate from production.

## Gotchas
- **Testing implementation:** class names and component state change. Test what the user sees.
- **One giant test:** the first failure hides the rest.
- **Retries hiding bugs:** a test that needs retries is still a defect to investigate.
- **Version mismatch:** run `npm ci` then install browsers from the same project so versions match.
- **Email confirmation:** pre-create confirmed test users instead of reading inboxes.
