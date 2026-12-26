# REDIS CACHING SKILLS
Checked: 2026-12-26. Redis and the Valkey fork share core commands; newer commands differ. Check the server version.

## Purpose
Use Redis for caching, expiry, queues, locks and rate limits without serving wrong or private data.

## Scope & Triggers
- **Use when:** caching, sessions, rate limiting, background jobs, leaderboards, pub/sub.
- **Do NOT use when:** browser or service worker caching (SEO PWA CODE QUALITY), fixing a query that only needs an index (SQL QUERY OPTIMIZATION first).

## 1. Non-Negotiable Guardrails
- Never expose Redis to the public internet. Require auth and TLS.
- The database stays the source of truth.
- Every cache key has a TTL.
- Per-user data has the user or tenant ID in the key.
- Never use `KEYS` or `FLUSHALL` in production; use `SCAN`.
- App still works, slower, if the cache is down.

## 2. Key Design
`app:env:entity:id:version` — example `shop:prod:product:42:v1`.

## 3. Cache Patterns
- **Cache-aside (default):** read cache; on miss read database, store with TTL.
- **Invalidate on write:** commit to database first, then `UNLINK` the key.
- **Write-through:** update both on write.
- **Stampede protection:** a short lock with `SET key token NX PX 5000`, or serve stale while one worker refreshes.
- **TTL jitter:** add random seconds so keys do not expire together.
- **Negative caching:** cache "not found" for a short time.
```js
async function getCached(redis, key, ttl, load) {
  try {
    const hit = await redis.get(key);
    if (hit !== null) return JSON.parse(hit);
  } catch (e) { console.warn('cache read failed', e.message); }
  const value = await load();
  try {
    const jitter = Math.floor(Math.random() * 30);
    await redis.set(key, JSON.stringify(value ?? null), 'EX', ttl + jitter);
  } catch (e) { console.warn('cache write failed', e.message); }
  return value;
}
```
(ioredis syntax; node-redis uses `{ EX: seconds }`.)

## 4. Data Types
- String: cache, counters. Hash: object fields. Set: unique members. Sorted set: leaderboards, delayed jobs. List: simple queue. Stream: durable queue with consumer groups.

## 5. Rate Limiting
Fixed window, atomic:
```lua
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return n
```
- Allow while n <= limit; else HTTP 429 with Retry-After.
- Sliding window or token bucket when bursts at window edges matter.
- Redis 8.8+ has `INCREX` for window counters.
- Key by user ID, and by IP for signed-out routes. Trust proxy headers only from your proxy.
- For login and payments, decide deliberately what happens when Redis is down (usually refuse).

## 6. Queues
- Prefer a library (BullMQ for Node) or Streams: `XADD`, `XGROUP`, `XREADGROUP`, `XACK`, `XAUTOCLAIM`.
- Delivery is at least once: jobs must be idempotent.
- Retry with backoff and a dead-letter stream. Trim streams.
- Pub/sub does not keep messages; never use it for jobs.
- Queue data needs persistence and `maxmemory-policy noeviction`; caches use `allkeys-lru` or `lfu`. Use separate instances.

## 7. Locks
- `SET lock token NX PX ttl`; release with a script that deletes only if the token matches.
- A lock can expire mid-work. For money or stock, rely on database constraints.

## 8. Hosting Notes
- Serverless and Cloudflare Workers: an HTTP Redis service such as Upstash is simplest; check current free limits. Workers KV is eventually consistent and unsuitable for exact counters.
- Alpine local testing: `apk add redis`, then `redis-server --bind 127.0.0.1 --daemonize no` in its own tab.
- Check license terms (Redis 8 offers AGPLv3 among its options; Valkey is BSD).

## 9. Verification Checklist
- Hit, miss and expiry observed (`TTL key`).
- Update shows fresh data.
- User A never receives user B's cache.
- Limit returns 429 at limit + 1.
- App survives Redis stopped.

## 10. Advanced Patterns

### Release a lock safely
```lua
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
```

### Idempotency key
- `SET idem:{user}:{key} pending NX EX 86400`.
- If it exists, return the stored result or "in progress".
- Keep a database unique constraint for payments.

### Sessions
- Random opaque ID, data in a hash, TTL refreshed on use with a maximum lifetime.
- Keep a set of session IDs per user to support "log out everywhere".

### Leaderboard
```
ZADD lb:week:2026-52 GT 1500 user:42
ZREVRANGE lb:week:2026-52 0 9 WITHSCORES
ZREVRANK lb:week:2026-52 user:42
```
Set an expiry on each period key. Scores must be computed by the server.

### Stream worker
```
XGROUP CREATE jobs workers $ MKSTREAM
XADD jobs * type email id 123
XREADGROUP GROUP workers w1 COUNT 10 BLOCK 5000 STREAMS jobs >
XACK jobs workers <entry-id>
XAUTOCLAIM jobs workers w2 60000 0
```

### Monitoring
- Watch hit ratio, memory, evictions, latency and pending entries.
- Use `INFO`, `SLOWLOG GET`, `--bigkeys`.
- Pipeline many commands to save round trips.

## Gotchas
- **Key without TTL:** memory grows → plain SET removes an old TTL → set TTL every time.
- **Big keys:** latency spikes → split them.
- **Cached errors:** failure stays for hours → cache successful results only.
- **Stale race:** old value written after invalidation → short TTL or versioned keys.
