# TELEGRAM BOTS SKILLS
Checked: 2026-12-26 (Bot API 10.5 dated 2026-11-22). Verify limits in the official docs.

## Purpose
Build Telegram bots with clear commands, verified webhooks, usable keyboards and abuse control. A verified result handles duplicates, floods and blocked users without crashing.

## Scope & Triggers
- **Use when:** Telegram bots, notifications, group tools, Mini App launchers.
- **Do NOT use when:** Discord (DISCORD BOTS) or Messenger (MESSENGER BOTS).

## 1. Non-Negotiable Guardrails
- Token from BotFather stays in environment variables; revoke it if leaked.
- Verify the webhook secret header.
- Identify users by numeric `from.id`, never by username.
- Admin commands check an allowlist on the server.
- Do not message users who never started the bot or who blocked it.
- Use a user-account API only with the user's clear understanding; this file covers bots.

## 2. Polling Versus Webhook
| Mode | Use |
|---|---|
| `getUpdates` | local development, a phone terminal |
| webhook | production with public HTTPS |
Only one can be active.

## 3. Minimal Webhook on Workers
```js
export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") return new Response("ok");
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
      return new Response("forbidden", { status: 401 });
    }
    const update = await request.json();
    ctx.waitUntil(handle(update, env).catch((e) => console.error("update failed", e.message)));
    return new Response("ok");
  },
};

async function api(env, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.error_code} ${data.description}`);
  return data.result;
}
```
Set the webhook from a safe shell, with values in variables:
```sh
curl -s "https://api.telegram.org/bot$BOT_TOKEN/setWebhook" \
  --data-urlencode "url=$WEBHOOK_URL" \
  --data-urlencode "secret_token=$WEBHOOK_SECRET"
```

## 4. Commands
```js
async function handle(update, env) {
  if (update.callback_query) return onButton(update.callback_query, env);
  const msg = update.message;
  if (!msg?.text) return;
  const [command, ...args] = msg.text.trim().split(/\s+/);
  const name = command.split("@")[0];
  const reply = (text, extra = {}) => api(env, "sendMessage", { chat_id: msg.chat.id, text, ...extra });

  if (name === "/start") return reply("Welcome. Send /help to see what I can do.");
  if (name === "/help") return reply("/order <number> - check an order\n/help - this list");
  if (name === "/order") {
    if (!/^\d{1,10}$/.test(args[0] ?? "")) return reply("Use: /order 1234");
    return reply(await orderStatus(msg.from.id, args[0]));
  }
  if (msg.chat.type === "private") return reply("I did not understand. Send /help.");
}
```
Register the menu with `setMyCommands`.

## 5. Keyboards
```js
await reply("Order 1234", {
  reply_markup: { inline_keyboard: [[
    { text: "Track", callback_data: "track:1234" },
    { text: "Cancel", callback_data: "cancel:1234" },
  ]] },
});

async function onButton(q, env) {
  const [action, id] = q.data.split(":");
  const order = await findOrder(id);
  if (!order || order.telegramId !== q.from.id) {
    return api(env, "answerCallbackQuery", { callback_query_id: q.id, text: "Not allowed" });
  }
  await api(env, "answerCallbackQuery", { callback_query_id: q.id });
}
```
- `callback_data` is at most 64 bytes and can be forged: verify ownership.
- Always answer callback queries.
- Confirm destructive actions with a second button.
- Reply keyboards suit persistent choices; inline keyboards suit actions on a message.

## 6. Conversations
Store state per chat and user in a database with an expiry. Offer `/cancel`. Never keep it only in memory on serverless hosts.

## 7. Limits and Delivery
- Message text up to 4096 characters; split long output.
- About 1 message per second per chat, 20 per minute in a group, around 30 per second overall for broadcasts.
- On 429 wait `parameters.retry_after`.
- On 403 (blocked) mark the user inactive.
- Broadcasts go through a queue with opt-out.
- Deduplicate by `update_id`.

## 8. Formatting
Prefer `parse_mode: "HTML"` and escape `&`, `<`, `>` in user text.

## 9. Abuse Control
- Per-user rate limit and cooldown.
- Cap input length and file size.
- Group bots: privacy mode on unless all messages are truly needed.
- Log ids and actions, not message contents, by default.

## 10. Python Option
`python-telegram-bot` or `aiogram`; follow the installed version's docs, both change between majors.

## 11. Verification Checklist
- [ ] Request without the secret is rejected.
- [ ] Unknown command, long input, photo and sticker do not crash.
- [ ] Another user cannot press your buttons to act on your data.
- [ ] Duplicate update has no double effect.

## Gotchas
- **No updates:** webhook and polling conflict; check `getWebhookInfo`.
- **Endless retries:** handler returns errors → acknowledge, log, retry internally.
- **"can't parse entities":** unescaped formatting.
- **Group commands ignored:** handle `/cmd@botname`.
