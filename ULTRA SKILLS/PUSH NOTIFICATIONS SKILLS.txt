# PUSH NOTIFICATIONS SKILLS
Checked: 2026-12-26. Browser, Android and FCM behavior changes often; verify in official docs when web search is available.

## Purpose
Send useful web and Android notifications with clear consent, reliable delivery and sensible timing. A verified result is received, tapped and opened on a real device, and can be turned off.

## Scope & Triggers
- **Use when:** web push, VAPID, service worker notifications, FCM, Android notification permission or channels, reminders, scheduled alerts.
- **Do NOT use when:** email (EMAIL TEMPLATES), live in-app updates while open (REALTIME FEATURES), bot messages (bot files).

## 1. Non-Negotiable Guardrails
- Ask only after the user taps something that explains the value. Never on page load or first launch.
- A denied permission is respected; the app keeps working.
- Never send secrets, OTP codes or sensitive personal details in the visible text.
- Private keys and service account files stay on the server.
- The send endpoint is authenticated; users cannot target others.
- Every category can be switched off in the app.
- Marketing needs its own opt-in; transactional consent does not cover ads.
- Delivery is best effort. Never make a critical action depend on a push arriving.

## 2. Standard Workflow
1. List notification types: trigger, audience, text, tap target, frequency cap.
2. Choose transport: Web Push (VAPID) or FCM; FCM for native Android.
3. Build consent UI and preferences.
4. Store one subscription per device.
5. Send from the server with cleanup of dead ones.
6. Add scheduling and quiet hours.
7. Test on real devices: foreground, background, closed.

## 3. Consent Flow
States: unsupported, needs install (iOS), default, granted, denied.
```ts
export function pushState() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)
  const standalone = matchMedia('(display-mode: standalone)').matches
  if (ios && !standalone) return 'needs-install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return 'unsupported'
  return Notification.permission          // 'default' | 'granted' | 'denied'
}
```
- `default`: show "Get order updates" button.
- `denied`: explain how to re-enable in browser or system settings; do not nag.
- iOS and iPadOS 16.4+: web push works only for a site added to the Home Screen with a web app manifest, and permission must come from a tap. Show Add to Home Screen steps.

## 4. Web Push Setup
```sh
npm i web-push
npx web-push generate-vapid-keys
```
Put `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:you@yourdomain` in server env. Changing keys invalidates subscriptions.

Subscribe, called directly from the click handler:
```ts
const toBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, c => c.charCodeAt(0))
}

export async function subscribe(publicKey: string) {
  if ((await Notification.requestPermission()) !== 'granted') return null
  await navigator.serviceWorker.register('/sw.js')
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription() ??
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) })
  const res = await fetch('/api/push/subscriptions', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub),
  })
  if (!res.ok) throw new Error('Could not save subscription')
  return sub
}

export async function unsubscribe() {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await fetch('/api/push/subscriptions', {
    method: 'DELETE', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  })
  await sub.unsubscribe()
}
```
`sw.js`
```js
self.addEventListener('push', event => {
  let data = {}
  try { data = event.data?.json() ?? {} } catch { data = { body: event.data?.text() } }
  event.waitUntil(self.registration.showNotification(data.title || 'Update', {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    tag: data.tag,
    data: { url: data.url || '/' },
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = new URL(event.notification.data.url, self.location.origin)
  if (url.origin !== self.location.origin) return
  event.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = list.find(c => c.url === url.href)
    return open ? open.focus() : clients.openWindow(url.href)
  })())
})
```
Always show a notification for every push; silent pushes are penalized or revoked.
Re-sync the subscription on each app start, since it can change without an event.
Safari 18.4+ also accepts Declarative Web Push: `{"web_push":8030,"notification":{"title":"...","navigate":"https://..."}}`. Keep the service worker for other browsers.

## 5. Storage And Sending
```sql
create table push_subscriptions (
  endpoint text primary key,
  user_id uuid not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on push_subscriptions (user_id);
```
Take `user_id` from the session, never the body. Validate that `endpoint` is an HTTPS URL of a known push service before the server calls it. Remove the subscription on logout on shared devices.
```ts
import webpush from 'web-push'

webpush.setVapidDetails(process.env.VAPID_SUBJECT!,
  process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)

export async function sendToUser(userId: string, msg: { title: string; body: string; url: string; tag?: string }) {
  const { rows } = await db.query('select * from push_subscriptions where user_id = $1', [userId])
  await Promise.all(rows.map(async r => {
    try {
      await webpush.sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify(msg), { TTL: 3600, urgency: 'normal' })
    } catch (e: any) {
      if (e.statusCode === 404 || e.statusCode === 410)
        await db.query('delete from push_subscriptions where endpoint = $1', [r.endpoint])
      else console.error('push failed', e.statusCode)
    }
  }))
}
```
Keep payloads small (under about 3 KB). Retry 429 and 5xx with backoff. Batch large audiences through a queue.

## 6. Android Permission And Channels
Manifest: `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />` (runtime permission on Android 13+). Channels are required on Android 8+.
```kotlin
class MainActivity : AppCompatActivity() {
    private val ask = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        // update the settings switch; do not loop on denial
    }

    fun enableNotifications() {   // call from a button
        if (Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS)
    }
}

fun createChannels(context: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val orders = NotificationChannel("orders", "Order updates", NotificationManager.IMPORTANCE_DEFAULT)
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(orders)
}
```
Use separate channels per category. After creation the user controls importance.
Build taps with `PendingIntent.FLAG_IMMUTABLE` and validate deep link data.

## 7. FCM
- Send with the Admin SDK or HTTP v1 only.
- `notification` messages are shown by the system when the app is in the background; in the foreground your code shows them. `data` messages go to your code.
- Current SDKs deprecate registration tokens in favor of Firebase Installation ID registration (`register()` and `onRegistered`; Android messaging 25.1+, web SDK 12.14+). Token APIs still work. Follow the official migration guide and never mix both in one app.
```ts
import { getMessaging } from 'firebase-admin/messaging'

await getMessaging().send({
  token: deviceToken,              // use `fid` after migrating, with a current Admin SDK
  notification: { title: 'Order ready', body: 'Pick it up any time today.' },
  data: { url: '/orders/123' },
  android: { priority: 'high', notification: { channelId: 'orders' } },
})
```
Delete identifiers that FCM reports as unregistered. Use `high` priority only for time-sensitive visible messages.
Capacitor: `@capacitor/push-notifications`; React Native/Expo: `expo-notifications`; Flutter: `firebase_messaging`. Test on a device build.

## 8. Scheduling
Server schedule table:
```sql
create table scheduled_pushes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  payload jsonb not null,
  send_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','cancelled','failed')),
  dedupe_key text unique
);
create index scheduled_due_idx on scheduled_pushes (send_at) where status = 'pending';
```
Claim safely from a cron worker:
```sql
update scheduled_pushes set status = 'sending'
where id in (select id from scheduled_pushes
             where status = 'pending' and send_at <= now()
             order by send_at limit 100 for update skip locked)
returning *;
```
- Store the user's IANA time zone (`Asia/Manila`); compute recurring times in it.
- Quiet hours default 21:00 to 08:00 local except urgent items the user asked for.
- Cancel pending rows when the order or booking is cancelled.
- Recover rows stuck in `sending`.
Android local reminders: WorkManager for flexible timing; exact alarms only when the app's core job needs them (restricted permission and Play policy). Reschedule after reboot if using alarms.
A browser cannot reliably schedule its own future notification; schedule on the server.

## 9. Writing Notifications
Title says what happened; body says what to do. "Your 3:00 PM booking is confirmed." No fake urgency. Group with `tag` or collapse key instead of stacking duplicates.

## 10. Verification Checklist
- [ ] Permission asked only after a tap.
- [ ] Received in foreground, background and closed on real devices.
- [ ] Tap opens the right screen.
- [ ] Off switch and logout stop delivery.
- [ ] Dead subscriptions removed.
- [ ] No sensitive text on the lock screen.

## Gotchas
- **No prompt on iPhone:** opened in Safari tab → install to Home Screen.
- **`await` before the prompt:** user gesture lost → request permission first in the click.
- **Service worker scope:** file in a subfolder cannot control the site → serve from the root.
- **Works in debug only:** wrong signing or Firebase config → check the release app registration.
- **Battery restrictions on some phones:** delays or drops → say delivery is not guaranteed.
- **Duplicate sends:** job retried → use `dedupe_key`.
