# REALTIME FEATURES SKILLS

## Purpose
Build live features (chat, notifications, multiplayer, dashboards, presence) that stay correct after disconnects.

## Scope & Triggers
- **Use when:** WebSockets, server-sent events (SSE), presence, typing indicators, live updates.
- **Do NOT use when:** offline sync queue (OFFLINE-FIRST DATA), push while app is closed (FIREBASE), platform-specific channel setup (SUPABASE).

## 1. Non-Negotiable Guardrails
- Authenticate at connect and authorize every room and action on the server.
- Server is authoritative for scores, cards, money and turns. Never send a player hidden information.
- Validate every message against a schema; limit size and rate.
- Use wss in production and check the Origin header.
- Do not put long-lived tokens in the URL; use a cookie, first message, or one-time ticket.
- Persist what matters before broadcasting it.

## 2. Choose The Transport
- **Polling:** updates every 30 s or more is fine.
- **SSE:** server to client only (feeds, progress, AI streaming). Auto-reconnects.
- **WebSocket:** two-way, frequent messages.
- **Managed:** Supabase Realtime, Firestore listeners, Durable Objects.

## 3. Message Protocol
```json
{ "v": 1, "type": "move", "id": "client-uuid", "room": "r1", "seq": 17, "data": {} }
```
- Client `id` makes retries safe; server ignores duplicates.
- Server assigns `seq` per room.
- On a gap, request events after the last seq or a full snapshot.
- Reply with ack or a typed error.

## 4. Reconnecting Client
```js
function connect(url, onMsg, onStatus) {
  let ws, tries = 0, stopped = false, timer;
  function open() {
    onStatus('connecting');
    ws = new WebSocket(url);
    ws.onopen = () => { tries = 0; onStatus('online'); };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { console.warn('bad message'); return; }
      onMsg(m);
    };
    ws.onclose = () => {
      if (stopped) return;
      onStatus('offline');
      const wait = Math.min(30000, 1000 * 2 ** tries++) * (0.5 + Math.random() / 2);
      timer = setTimeout(open, wait);
    };
  }
  open();
  return {
    send: (m) => ws.readyState === 1 && (ws.send(JSON.stringify(m)), true),
    close: () => { stopped = true; clearTimeout(timer); ws.close(); }
  };
}
```
- After reconnect: authenticate, rejoin rooms, resync.
- Reconnect on `online` and when the tab becomes visible; phones suspend sockets.
- Stop retrying on authorization failure.

## 5. Presence and Typing
- Heartbeat every 20-30 s; offline after missed beats, with a short grace period.
- Count connections per user (several tabs).
- Typing events: throttle and auto-expire after a few seconds.
- Do not reveal presence to people who should not see it.

## 6. SSE
- Headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache`.
- Each event: `id:` line, `data:` line, blank line.
- Browser sends `Last-Event-ID` on reconnect; replay from there.
- Send comment pings; disable proxy buffering.
- `EventSource` cannot set custom headers; use cookies or fetch streaming.

## 7. Cloudflare Durable Objects
- One object per room is the coordination point.
- Use the hibernation API: `this.ctx.acceptWebSocket(server)`, `webSocketMessage`, `webSocketClose`.
- Keep per-socket data with `serializeAttachment`; keep room state in storage, because memory is lost on hibernation.
- Use alarms for turn timers.

## 8. Scaling and UX
- Several servers need a shared pub/sub and a stored event log.
- Drop or close slow clients (watch bufferedAmount).
- Optimistic UI: show pending, confirm or roll back.
- Show connection state; batch renders for fast streams.

## 9. Verification Checklist
- Airplane mode on and off: no lost or duplicate items.
- Two devices stay consistent.
- Unauthorized join is refused.
- Server restart recovers.
- Listeners and timers cleaned up on unmount.

## 10. Server Patterns

### Node WebSocket server (ws)
```js
import { WebSocketServer } from 'ws';
const wss = new WebSocketServer({ port: 8080, maxPayload: 16 * 1024 });
wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); }
    catch (e) { ws.send(JSON.stringify({ type: 'error', code: 'bad_json' })); return; }
    handle(ws, msg); // authenticate first, then authorize per type
  });
  ws.on('error', (e) => console.warn('socket', e.message));
});
const beat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 30000);
wss.on('close', () => clearInterval(beat));
```
This is a skeleton: `handle`, Origin checks, authentication and rate limits must be written.

### Turn-based games
- Keep state as a machine: waiting, dealing, turn, showdown, finished.
- Accept an action only from the current player in the current state.
- Send each player a filtered view.
- Shuffle on the server with a cryptographic random source.
- Give disconnected players a grace period, then auto-act.

### Chat
- Cursor pagination for history, unread count from last read seq.
- Render text as text, never raw HTML. Provide block and report.

## Gotchas
- **Double messages in React dev:** effect ran twice without cleanup.
- **Drops after a minute idle:** proxy timeout → heartbeat.
- **Reconnect storm:** no jitter → add backoff and jitter.
- **Trusting client time:** unfair timers → server clock decides.
