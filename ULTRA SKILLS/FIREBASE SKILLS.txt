# FIREBASE SKILLS
Checked: 2026-12-26. Verify SDK versions, pricing and limits in official docs when web search is available.

## Purpose
Build with Firebase Auth, Firestore, Storage, Hosting, Functions and Cloud Messaging with rules that deny by default and predictable cost.

## Scope & Triggers
- **Use when:** Firebase projects, Firestore, security rules, FCM push, Firebase Hosting.
- **Do NOT use when:** Supabase or SQL projects. SECURITY files win on safety.

## 1. Non-Negotiable Guardrails
- The web config (apiKey, projectId) is public by design. Rules protect data, not the key.
- Never ship service account JSON or Admin SDK code to a client or git.
- Never leave test-mode rules (`allow read, write: if true`).
- Admin SDK bypasses rules; server code must check authorization itself.
- Set budget alerts on paid plans. An alert does not stop spending.

## 2. Standard Workflow
1. Create project; separate dev and prod.
2. Model data from the screens' queries.
3. Write rules with each collection, then test.
4. Add indexes that queries require.
5. Deploy only the part that changed (`firebase deploy --only firestore:rules`).

## 3. Auth
- Use the modular SDK: `import { getAuth, onAuthStateChanged } from 'firebase/auth'`.
- Wait for the first auth state before redirecting.
- Add authorized domains. Prefer popup, or follow the current redirect guidance for your domain.
- Roles: custom claims set by Admin SDK only; refresh the ID token after changes.
- Servers verify ID tokens with `verifyIdToken`.
- Enable App Check to reduce abuse; it does not replace rules.

## 4. Firestore Modeling
- Collections and documents, max 1 MiB per document.
- Subcollection for unbounded lists (messages), not arrays.
- Duplicate small display fields to avoid many reads; plan how to update them.
- Paginate with `limit` and `startAfter`.
- Counters: use aggregation `getCountFromServer` or sharded counters for heavy writes.
- Use transactions or batched writes for related changes.
- Deleting a document does not delete its subcollections.

## 5. Rules Template
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /notes/{id} {
      allow read: if request.auth != null
        && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null
        && request.resource.data.userId == request.auth.uid
        && request.resource.data.keys().hasOnly(['userId','body','createdAt'])
        && request.resource.data.body is string
        && request.resource.data.body.size() <= 5000
        && request.resource.data.createdAt == request.time;
      allow update: if request.auth != null
        && resource.data.userId == request.auth.uid
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['body'])
        && request.resource.data.body is string
        && request.resource.data.body.size() <= 5000;
      allow delete: if request.auth != null
        && resource.data.userId == request.auth.uid;
    }
  }
}
```
- Rules are not filters: the query must include the same condition (`where('userId','==',uid)`).
- Test allowed and denied cases in the Rules Playground, or the emulator (needs Java).

## 6. Storage
- New usage generally requires the pay-as-you-go (Blaze) plan; confirm before recommending it to a free-tier user.
- Rules: owner path `users/{uid}/...`, check `request.resource.size` and `contentType`.

## 7. Hosting and Functions
- Static sites and SPAs: Firebase Hosting; add the SPA rewrite to `index.html`.
- SSR frameworks: Firebase App Hosting.
- `firebase hosting:channel:deploy preview` for previews.
- Cloud Functions (2nd gen) need Blaze. Set region and max instances.
- Triggers can run more than once; make them idempotent.

## 8. Push Messaging (FCM)
- Firebase is moving device targeting from registration tokens to Firebase Installation IDs (FIDs). Old token methods are deprecated on newer SDKs; existing tokens still work.
- Read the current FCM docs for the platform's SDK version before writing registration code. Send through the HTTP v1 API or Admin SDK only.
- Web push needs HTTPS, a service worker (`firebase-messaging-sw.js`), a VAPID key and user permission.
- Ask permission after a user action that explains the benefit.
- Store one record per device with updated_at; remove it on logout and when sending reports it invalid.
- One service worker scope conflicts with an existing PWA worker: merge them or pass the registration explicitly.
- Verify topic support for the registration method you use.

## 9. Verification Checklist
- Signed-out and wrong-user reads and writes are denied.
- Extra or wrong-type fields are rejected.
- Listeners are unsubscribed on unmount.
- Push tested in foreground and background.
- Usage dashboard shows no runaway reads.

## 10. Advanced Patterns

### Membership rules
```
match /teams/{teamId} {
  function isMember() {
    return request.auth != null &&
      exists(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid));
  }
  allow read: if isMember();
  match /messages/{msgId} {
    allow read: if isMember();
    allow create: if isMember()
      && request.resource.data.keys().hasOnly(['uid','text','createdAt'])
      && request.resource.data.uid == request.auth.uid
      && request.resource.data.text is string
      && request.resource.data.text.size() > 0
      && request.resource.data.text.size() <= 2000
      && request.resource.data.createdAt == request.time;
  }
}
```
- Members documents are written only by trusted server code.
- `get` and `exists` in rules cost reads and have per-request limits.

### React listener
```js
useEffect(() => {
  if (!uid) return;
  const q = query(collection(db, 'notes'),
    where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(q,
    (snap) => setNotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => setError(err.message));
}, [uid]);
```

### Offline
- Enable persistent local cache when the app must work offline.
- Show pending writes using snapshot metadata. Transactions fail offline.

### Trusted actions
- Payments, roles and scores go through callable functions that check `request.auth`, validate input and use a transaction.
- Store function secrets with the secrets manager, not in source.

## Gotchas
- **Missing index error:** open the link in the error to create it.
- **Huge bill:** listener or effect loop re-reads → check effect dependencies.
- **permission-denied on a list:** query does not match the rule → add the where clause.
- **Server timestamp null:** local pending write → handle it in the UI.
