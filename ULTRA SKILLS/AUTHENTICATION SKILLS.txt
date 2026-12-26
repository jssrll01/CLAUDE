# AUTHENTICATION SKILLS
Checked: 2026-12-26. Based on NIST SP 800-63B-4, OAuth security BCP (RFC 9700) and OWASP practice. OAuth 2.1 is still an IETF draft.

## Purpose
Build signup, login, verification, password reset, social login and sessions that resist takeover. A verified result passes the abuse tests in section 12.

## Scope & Triggers
- **Use when:** accounts, login, logout, sessions, cookies, tokens, OAuth, magic links, passkeys, MFA, account recovery.
- **Do NOT use when:** deciding what a signed-in user may do (AUTHORIZATION ROLES), form wording only (UX WRITING), first-run steps (ONBOARDING FLOW).

## 1. Non-Negotiable Guardrails
- Prefer a maintained provider or library (Supabase Auth, Firebase Auth, Better Auth, Auth.js, the framework's own). Hand-roll only when asked, and say the risk.
- Never store or log plaintext passwords, reset tokens, session tokens or OTP codes.
- All checks run on the server. A hidden button is not security.
- Session tokens go in `HttpOnly; Secure` cookies, not `localStorage`, for web apps with a server.
- Never put tokens in URLs, except single-use email links that expire quickly.
- Same response for "unknown account" and "wrong password".
- Never create mock login bypasses in production code.
- SECURITY files still apply.

## 2. Standard Workflow
1. Ask: web, mobile or both? Own server or provider? Which login methods? Any admin accounts (require MFA)?
2. Choose provider or library; read its current docs.
3. Design tables and flows; state what happens on every failure.
4. Add rate limits and audit events.
5. Build UI with correct `autocomplete`.
6. Test abuse cases.

## 3. Choose The Session Model
| App | Use |
|---|---|
| Server-rendered or SPA with same-site API | opaque session id in cookie, stored server-side |
| SPA calling a separate API | backend-for-frontend that holds the tokens |
| Native mobile | OAuth code + PKCE in the system browser; refresh token in Keystore/Keychain |
| Service to service | client credentials or signed short-lived tokens |
JWTs are not revocable by themselves. Keep them short (minutes) with a revocable refresh token.

## 4. Data Model (own sessions)
```sql
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  email_verified_at timestamptz,
  password_hash text,
  created_at timestamptz not null default now()
);
create unique index users_email_uq on users (lower(email));

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_idx on sessions (user_id);

create table one_time_tokens (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  purpose text not null check (purpose in ('verify_email','reset_password')),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table identities (
  provider text not null,
  provider_user_id text not null,
  user_id uuid not null references users(id) on delete cascade,
  primary key (provider, provider_user_id)
);
```

## 5. Passwords
- Password only: minimum 15 characters. With MFA: minimum 8. Allow at least 64, spaces and Unicode.
- No composition rules, no forced periodic change, no security questions.
- Reject common and breached passwords (local list, or Have I Been Pwned range API, which receives only a hash prefix).
- Allow paste, password managers and a show-password toggle. Never silently truncate.
- Hash with argon2id when available; Node's built-in scrypt needs no native build:

```ts
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

const OPTS: ScryptOptions = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }
const derive = (pw: string, salt: Buffer, opts: ScryptOptions) =>
  new Promise<Buffer>((ok, fail) =>
    scrypt(pw.normalize('NFKC'), salt, 64, opts, (e, k) => (e ? fail(e) : ok(k))))

export async function hashPassword(pw: string) {
  const salt = randomBytes(16)
  const key = await derive(pw, salt, OPTS)
  return `scrypt$${OPTS.N}$${salt.toString('base64')}$${key.toString('base64')}`
}

export async function verifyPassword(pw: string, stored: string) {
  const [, n, salt, key] = stored.split('$')
  const expected = Buffer.from(key, 'base64')
  const actual = await derive(pw, Buffer.from(salt, 'base64'), { ...OPTS, N: Number(n) })
  return timingSafeEqual(actual, expected)
}
```
Each hash uses about 128 MiB. On small free hosts use `N: 2 ** 15, p: 3`, and limit concurrent logins.

## 6. Signup, Verification, Login
Signup:
1. Validate and normalize email (trim, lowercase domain); enforce password rules.
2. If the email exists, show the same "check your email" result and send a "you already have an account" message.
3. Create user, send a single-use verification link (24 hours).
4. Block sensitive actions until verified.

Login:
```ts
// DUMMY is one hash made at startup, so unknown emails cost the same time
export async function login(email: string, password: string, ip: string) {
  await limiter.check(`ip:${ip}`)
  await limiter.check(`acct:${email.toLowerCase()}`)
  const user = await users.byEmail(email)
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY)
  if (!user || !user.passwordHash || !ok) {
    await audit('login_failed', { ip })
    throw new AuthError('Invalid email or password')
  }
  return createSession(user.id)   // always a NEW token
}
```
Rate limits: slow down per account and per IP with growing delays. Avoid permanent lockout, which lets attackers lock out victims.

## 7. Sessions And CSRF
```ts
import { createHash, randomBytes } from 'node:crypto'
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
  await db.query('insert into sessions(token_hash,user_id,expires_at) values($1,$2,$3)',
    [sha256(token), userId, expiresAt])
  return { token, expiresAt }
}
```
Cookie: `__Host-session=<token>; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=<date>`
(`__Host-` requires Secure, Path=/ and no Domain.)

CSRF for cookie auth, on every state-changing request:
```ts
export function assertSameOrigin(req: Request, allowed: string) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return
  if (req.headers.get('origin') !== allowed) throw new AuthError('Bad origin', 403)
}
```
Keep SameSite plus this check or a CSRF token. GET never changes data.

Lifetimes: set an idle timeout and an absolute timeout by risk (admin: short). Require re-authentication for password, email, MFA, payout changes and account deletion.
Logout: delete the server row AND clear the cookie. Offer "sign out all devices".

## 8. Password Reset
1. Always answer: "If an account exists, we sent a link."
2. Token: 32 random bytes; store only its hash; expires in 15 to 60 minutes; single use.
3. Build the link from a configured base URL, never from the request `Host` header.
4. Reset page sends `Referrer-Policy: no-referrer` and loads no third-party scripts.
5. Consume atomically, then set the password and revoke all sessions:
```sql
update one_time_tokens set used_at = now()
where token_hash = $1 and purpose = 'reset_password'
  and used_at is null and expires_at > now()
returning user_id;
```
6. Notify the user by email. Recovery must not be weaker than login; keep MFA required.

## 9. OAuth And OpenID Connect
- Authorization Code flow with PKCE (S256). No implicit or password grant.
- Exact redirect URI match. Random `state` and, for OIDC, `nonce`, bound to this browser.
- Use a certified library (`openid-client`, `arctic` or the framework provider):
```ts
import * as client from 'openid-client'

const config = await client.discovery(new URL('https://accounts.google.com'),
  process.env.GOOGLE_CLIENT_ID!, process.env.GOOGLE_CLIENT_SECRET!)

export async function start() {
  const verifier = client.randomPKCECodeVerifier()
  const state = client.randomState()
  const nonce = client.randomNonce()
  const url = client.buildAuthorizationUrl(config, {
    redirect_uri: process.env.OAUTH_REDIRECT!, scope: 'openid email profile',
    code_challenge: await client.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256', state, nonce,
  })
  return { url, verifier, state, nonce }   // keep the last three in a short HttpOnly cookie
}

export async function finish(current: URL, saved: { verifier: string; state: string; nonce: string }) {
  const tokens = await client.authorizationCodeGrant(config, current, {
    pkceCodeVerifier: saved.verifier, expectedState: saved.state,
    expectedNonce: saved.nonce, idTokenExpected: true,
  })
  return tokens.claims()!
}
```
- Identify users by `(issuer, sub)`, never by email alone.
- Link to an existing account only when the provider says the email is verified AND the local account is verified, or after the user signs in to the local account.
- Request the smallest scopes. Encrypt stored provider tokens.
- Validate any post-login `next` URL: relative path only, rejecting `//` and backslashes.
- Refresh tokens for public clients: rotate, and revoke the whole family on reuse.

## 10. MFA And Passkeys
- Passkeys (WebAuthn) resist phishing; offer them first. Use `@simplewebauthn/server` and `/browser`.
- Server stores credential id, public key, counter, transports; verify challenge, origin and RP ID; challenge is single use.
- TOTP: encrypt the secret, rate limit codes, reject reuse of the same time step.
- Give one-time recovery codes, stored hashed, shown once.
- SMS is the weakest option; do not use it for admins.

## 11. Frontend
- `autocomplete`: `username`, `current-password`, `new-password`, `one-time-code`.
- States: checking session (no login flash), signed out, signed in, expired (keep the unsaved draft, ask to sign in, return to the page).
- Protect routes on the server; client redirects are only for comfort.

## 12. Abuse Tests
- [ ] Wrong password and unknown email look and time alike.
- [ ] 20 fast attempts are throttled.
- [ ] Reset link works once, expires, and old sessions die.
- [ ] Old cookie after logout returns 401.
- [ ] OAuth callback with altered `state` fails.
- [ ] `?next=https://evil.example` stays on site.
- [ ] Cross-origin POST is rejected.
- [ ] No tokens or passwords in logs.

## Gotchas
- **Session fixation:** keeping the pre-login id → issue a new one at login.
- **Verifying by decoding a JWT:** decode is not verify → check signature, algorithm, issuer, audience, expiry.
- **Email scanners consume GET links:** consume on a button POST, not on page load.
- **Auth state race:** redirect before the SDK restores the session → wait for the first state.
- **Trusting `user_metadata`:** users can edit it → roles belong in server-controlled data.
- **Sample markup with a shorter `minlength`:** this file's password lengths win.
