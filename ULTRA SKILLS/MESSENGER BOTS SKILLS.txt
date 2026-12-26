# MESSENGER BOTS SKILLS
Checked: 2026-12-26. Meta changes messaging rules and API versions often; verify in Meta for Developers before launch.

## Purpose
Build Facebook Page Messenger bots with verified webhooks, replies inside policy and a clear path to a human. A verified result never sends outside the permitted window.

## Scope & Triggers
- **Use when:** Messenger Platform for a Facebook Page: auto replies, order status, lead intake.
- **Do NOT use when:** personal account automation (not allowed), Telegram or Discord.

## 1. Non-Negotiable Guardrails
- Use only the official Page API. No unofficial libraries that log in as a person.
- Page access token and app secret on the server only.
- Verify `X-Hub-Signature-256` on the raw body.
- Respect the messaging window.
- Say it is an automated assistant and offer a human.
- No unsolicited promotions or cold messages.

## 2. Messaging Rules
- **Standard window:** reply within 24 hours of the user's last message; promotional content allowed inside it.
- **Click-to-Messenger ads:** the window can be up to 7 days.
- **Human Agent tag:** manual replies by a person within 7 days; never for automated sends.
- **Other message tags and utility templates:** narrow approved uses only; several older tags have been changed or retired, so check the current list before using any.
- Outside every exception: do not send.

## 3. Setup
1. Meta app, add Messenger product, connect the Page.
2. Generate a Page access token.
3. Configure webhook URL and verify token; subscribe to `messages`, `messaging_postbacks`.
4. Test with app role accounts.
5. App Review and any business verification for `pages_messaging` before public use.
6. Publish a privacy policy and data deletion instructions.

## 4. Webhook
```js
import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
const app = express();

app.get("/webhook", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === process.env.VERIFY_TOKEN) {
    return res.status(200).send(req.query["hub.challenge"]);
  }
  res.sendStatus(403);
});

function validSignature(raw, header = "") {
  const expected = "sha256=" + createHmac("sha256", process.env.APP_SECRET).update(raw).digest("hex");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

app.post("/webhook", express.raw({ type: "application/json" }), (req, res) => {
  if (!validSignature(req.body, req.get("x-hub-signature-256"))) return res.sendStatus(401);
  const body = JSON.parse(req.body.toString("utf8"));
  res.sendStatus(200);
  for (const entry of body.entry ?? []) {
    for (const event of entry.messaging ?? []) {
      handle(event).catch((e) => console.error(e.message));
    }
  }
});
app.listen(process.env.PORT || 3000);
```
On serverless hosts finish work with the platform's background mechanism or a queue.

## 5. Replying
```js
const GRAPH = `https://graph.facebook.com/${process.env.GRAPH_VERSION}`;

async function send(psid, message) {
  const res = await fetch(`${GRAPH}/me/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.PAGE_TOKEN}` },
    body: JSON.stringify({ recipient: { id: psid }, messaging_type: "RESPONSE", message }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`send failed ${res.status}: ${await res.text()}`);
}

async function handle(event) {
  const psid = event.sender?.id;
  if (!psid || event.message?.is_echo) return;
  if (await seen(event.message?.mid)) return;
  const intent = event.postback?.payload ?? event.message?.quick_reply?.payload;
  if (intent === "HUMAN" || /agent|tao|staff/i.test(event.message?.text ?? "")) {
    await pauseBot(psid);
    return send(psid, { text: "A team member will reply here." });
  }
  if (await isPaused(psid)) return;
  await send(psid, {
    text: "Hi. I am the shop's automated assistant. What do you need?",
    quick_replies: [
      { content_type: "text", title: "Order status", payload: "STATUS" },
      { content_type: "text", title: "Talk to staff", payload: "HUMAN" },
    ],
  });
}
```

## 6. Conversation Design
- Short messages (text limit 2000 characters).
- Up to 13 quick replies; button templates hold up to 3 buttons.
- Get Started button and persistent menu.
- Support English, Filipino and Taglish phrasing.
- One question at a time; `cancel` always works.
- Verify identity before revealing order details (order number plus a second factor).

## 7. Handover
Pause the bot when staff replies or the user asks; resume after a set time or manually. Notify staff.

## 8. Data
- Store PSID, state and timestamps only.
- Honor deletion requests.
- Never ask for passwords, OTPs, PINs or full card numbers in chat.

## 9. Verification Checklist
- [ ] Bad signature rejected.
- [ ] Echoes and duplicates ignored.
- [ ] No send after the window closes.
- [ ] Human path works.

## Gotchas
- **Works only for you:** app not yet approved for the public.
- **Reply loop:** echoes not filtered.
- **Error about outside allowed window:** expected; do not work around it.
- **Token stops working:** password change or permission removal → regenerate.
