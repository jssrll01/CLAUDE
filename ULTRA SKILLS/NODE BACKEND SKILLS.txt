# NODE BACKEND SKILLS
Checked: 2026-12-26. Use a supported LTS (24 or 26). Node 20 is end of life.

## Purpose
Build Node servers with clear layers, ordered middleware, streaming for large data and graceful shutdown. A verified result survives bad input, slow clients and restarts without losing requests.

## Scope & Triggers
- **Use when:** Express, Fastify, Hono on Node, raw `node:http`, scripts, workers, streams, process management.
- **Do NOT use when:** route naming and response design (API DESIGN), auth rules (SECURITY files), Python (FASTAPI, PY).

## 1. Non-Negotiable Guardrails
- Validate every input at the edge.
- Secrets come from the environment; fail at boot if missing.
- No sync file, crypto or compression calls in request paths.
- Body size limits and request timeouts are always set.
- Never return stack traces to clients.
- After `uncaughtException`, log and restart; do not continue.

## 2. Structure
```text
src/server.js        listen and shutdown
src/app.js           middleware and routes
src/config.js        validated env
src/routes/
src/services/        business logic, no req/res
src/repositories/    database
src/middleware/
```

## 3. Config
```js
// src/config.js
import { z } from "zod";
const Env = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().min(1),
  ALLOWED_ORIGIN: z.string().url(),
});
export const config = Env.parse(process.env);
```
- Local: `node --env-file=.env --watch src/server.js`.

## 4. App With Express 5
```js
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { config } from "./config.js";

export const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  req.id = randomUUID();
  res.setHeader("x-request-id", req.id);
  next();
});
app.use(helmet());
app.use(cors({ origin: config.ALLOWED_ORIGIN, credentials: true }));
app.use(rateLimit({ windowMs: 60_000, limit: 120 }));
app.use(express.json({ limit: "100kb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/api/v1/orders", ordersRouter);

app.use((_req, res) => res.status(404).json({ ok: false, error: { code: "not_found" } }));
app.use((err, req, res, _next) => {
  const status = err.status ?? err.statusCode ?? 500;
  if (status >= 500) console.error(JSON.stringify({ id: req.id, msg: err.message, stack: err.stack }));
  res.status(status).json({ ok: false, error: { code: status >= 500 ? "internal" : err.code ?? "bad_request" } });
});
```
- Express 5 forwards rejected promises to the error handler. Express 4 does not.
- Express 5 wildcard paths are named: `/*splat`.
- Webhooks need the raw body: mount `express.raw()` on that route before `express.json()`.
- Behind a proxy set `app.set("trust proxy", 1)` with the correct hop count, or rate limits are wrong.

## 5. Middleware Order
request id → logging → security headers → CORS → rate limit → body parser → authentication → authorization → validation → handler → 404 → error handler.

```js
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ ok: false, error: { code: "invalid", details: result.error.issues } });
  req.valid = result.data;
  next();
};
```

## 6. Graceful Shutdown
```js
import { app } from "./app.js";
import { config } from "./config.js";
import { db } from "./db.js";

const server = app.listen(config.PORT, "0.0.0.0");
server.requestTimeout = 30_000;
server.headersTimeout = 35_000;

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`closing on ${signal}`);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(async () => {
    await db.end();
    process.exitCode = 0;
  });
  server.closeIdleConnections();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => { console.error(reason); shutdown("unhandledRejection"); });
```
(`process.exit` belongs inside app code here; the no-`exit` rule is for terminal scripts.)

## 7. Streams
```js
import { pipeline } from "node:stream/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { createGzip } from "node:zlib";

await pipeline(createReadStream("orders.csv"), createGzip(), createWriteStream("orders.csv.gz"));
```
- Use `pipeline`, never bare `.pipe()`; it propagates errors and cleans up.
- Backpressure: stop writing when `write()` returns false, resume on `drain`.
- Line by line:
```js
import readline from "node:readline";
for await (const line of readline.createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
  handle(line);
}
```
- Uploads: stream to object storage or use signed upload URLs; check size and real content type; generate the filename.

## 8. Background Work
- Slow tasks go to a queue (BullMQ with Redis, or a database job table), not the request.
- CPU-heavy work goes to `worker_threads`.
- Make jobs idempotent and retryable.

## 9. Built-ins Worth Using
- Global `fetch`, `AbortSignal.timeout`, `node:test`, `--watch`, `--env-file`.
- TypeScript type stripping runs erasable syntax directly; still type check with `tsc --noEmit`.
- `node:sqlite` for small local databases; check its stability level for your version.
- `crypto.timingSafeEqual` for secret comparison (equal lengths required).

## 10. Testing
```js
import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";

test("health", async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  const res = await fetch(`http://127.0.0.1:${server.address().port}/health`);
  assert.equal(res.status, 200);
});
```

## 11. Deployment and Verification
- `npm ci --omit=dev`, `NODE_ENV=production`, non-root user, health check path.
- Log structured JSON to stdout (pino); never log tokens or passwords.
- [ ] Missing env stops boot with a clear message.
- [ ] Bad JSON, huge body and unknown route return clean errors.
- [ ] SIGTERM finishes in-flight requests.
- [ ] `npm audit --omit=dev` reviewed.

## Gotchas
- **"Headers already sent":** replied twice → `return` after responding.
- **Works locally, not hosted:** bound to localhost or fixed port → `0.0.0.0` and `PORT`.
- **Memory climbs:** unbounded cache or buffering files → cap and stream.
- **CORS "fix" with `*` plus credentials:** invalid and unsafe → exact allowlist.
- **Pool exhaustion:** connection not released → release in `finally`.
