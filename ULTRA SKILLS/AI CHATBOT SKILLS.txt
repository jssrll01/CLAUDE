# AI CHATBOT SKILLS
Checked: 2026-12-26. Model names, prices and SDKs change; read the provider's current docs.

## Purpose
Build chat interfaces with streaming, bounded memory, controlled cost and honest behavior. A verified result can be stopped, resumed and rate limited, and never exposes a key.

## Scope & Triggers
- **Use when:** chat UI, assistants, streaming responses, conversation history.
- **Do NOT use when:** answering from documents (RAG SEARCH), prompt wording (PROMPT ENGINEERING), attack defense and quotas (AI SAFETY AND COST).

## 1. Non-Negotiable Guardrails
- Model calls go through your server; keys never reach the browser or APK.
- The client sends only the user's message and a conversation id; the server owns the system prompt and history.
- Every conversation read and write checks ownership.
- Output is untrusted: render as text or sanitized Markdown.
- Users are told they are talking to AI.

## 2. Architecture
```text
UI -> POST /api/chat -> auth -> quota -> load history -> trim -> model adapter -> stream -> save
```

## 3. Data Model
```sql
create table conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text,
  summary text,
  created_at timestamptz not null default now()
);
create table messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  status text not null default 'complete' check (status in ('complete','stopped','failed')),
  tokens_in int,
  tokens_out int,
  created_at timestamptz not null default now()
);
create index on messages (conversation_id, id);
```
Add grants and row policies (SUPABASE, SECURITY DATABASE).

## 4. Server Streaming
Keep one adapter per provider so the rest of the app does not depend on an SDK.
```js
// adapter contract: async generator yielding text pieces
// export async function* streamModel({ system, messages, signal, maxTokens })

export async function handleChat(request, env, user) {
  const { conversationId, message } = await request.json();
  if (typeof message !== "string" || !message.trim() || message.length > 4000) {
    return Response.json({ ok: false }, { status: 400 });
  }
  await assertOwner(env, conversationId, user.id);
  await consumeQuota(env, user.id);
  const history = await loadHistory(env, conversationId, 20);
  await saveMessage(env, conversationId, "user", message);

  const encoder = new TextEncoder();
  const abort = new AbortController();
  let full = "";
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      let status = "complete";
      try {
        for await (const piece of streamModel({
          system: SYSTEM_PROMPT,
          messages: [...history, { role: "user", content: message }],
          signal: abort.signal,
          maxTokens: 800,
        })) {
          full += piece;
          send({ text: piece });
        }
        send({ done: true });
      } catch (err) {
        status = abort.signal.aborted ? "stopped" : "failed";
        if (status === "failed") send({ error: "The reply failed. Try again." });
      } finally {
        if (full) await saveMessage(env, conversationId, "assistant", full, status);
        try { controller.close(); } catch { /* client already gone */ }
      }
    },
    cancel() { abort.abort(); },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
}
```

## 5. Client Streaming
```js
export async function sendMessage(body, { signal, onText }) {
  const res = await fetch("/api/chat", {
    method: "POST", signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw new Error(`chat ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const parts = buffer.split("\n\n");
    buffer = parts.pop();
    for (const part of parts) {
      if (!part.startsWith("data: ")) continue;
      const data = JSON.parse(part.slice(6));
      if (data.error) throw new Error(data.error);
      if (data.text) onText(data.text);
    }
  }
}
```

## 6. Memory
- **Window:** last N turns within a token budget.
- **Summary:** compress older turns into `summary` and send it with recent turns.
- **Facts:** durable user preferences stored only with consent, visible and deletable.
- Never mix memory between users.

## 7. Chat UX
- Stop, retry, copy, edit and resend, new chat.
- Typing indicator until the first token.
- Auto-scroll only when already at the bottom; show "jump to latest".
- Enter sends on desktop; on phones keep a send button with a real icon.
- Input stays usable above the keyboard (`dvh`, safe area).
- Announce completed replies with a polite live region, not every token.
- Sanitize Markdown; open links safely; code blocks scroll horizontally.

## 8. Failure Handling
| Case | Behavior |
|---|---|
| rate limited | wait message and retry button |
| timeout | keep the user's text, offer retry |
| stopped | keep partial reply, mark it |
| too long history | summarize and continue |
| refusal | show it plainly |

## 9. Verification Checklist
- [ ] No key in client bundle.
- [ ] Another user's conversation id is rejected.
- [ ] Stop actually cancels the upstream call.
- [ ] Quota and length limits enforced on the server.

## Gotchas
- **Stream arrives all at once:** proxy buffering or compression.
- **Broken characters:** decode with a streaming decoder.
- **Cost grows each turn:** whole history resent → trim and summarize.
- **Duplicate replies:** double submit → disable while streaming.
