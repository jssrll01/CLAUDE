# PLAY STORE LAUNCH SKILLS
Checked: 2026-12-26 against Play Console Help where noted. Policies change; verify before every submission. Not legal advice.

## Purpose
Take a finished Android app through account setup, listing, declarations, testing tracks and review without avoidable rejections. A verified result is a production release whose store listing and declarations match what the app does.

## Scope & Triggers
- **Use when:** publishing or updating on Google Play, listing text and graphics, testing tracks, rejections, policy forms.
- **Do NOT use when:** building or signing the artifact (APK DEV), sideload packaging (APK PACKING), drafting policies (LEGAL & COMPLIANCE).

## 1. Non-Negotiable Guardrails
- Upload `.aab` with Play App Signing; back up the upload keystore and passwords outside the repo.
- Declarations must be truthful and match app and SDK behavior.
- No fake reviews, bought installs or incentivized ratings.
- No copied names, icons or content that imitate another brand.
- `applicationId` can never change; `versionCode` must increase on every upload.

## 2. Current Requirements
- One-time developer registration fee (US$25) and identity verification.
- New apps and updates: target API 36 (Android 16) since 2026-08-31. Existing apps below API 35 are hidden from users on newer Android versions.
- Personal accounts created after 2023-11-13: a closed test with at least 12 testers opted in continuously for 14 days before production access.
- Native libraries must support 16 KB memory pages.
- Android developer verification is rolling out by region and affects apps installed outside Play too; check the current schedule.

## 3. Launch Workflow
1. Create and verify the developer account.
2. Create the app: name, language, app or game, free or paid (free cannot later become paid).
3. Complete "App content" declarations.
4. Build the store listing.
5. Internal testing → closed testing → (open testing) → production access → production.
6. Staged rollout and monitoring.

## 4. Store Listing
| Item | Limit / spec |
|---|---|
| App name | 30 characters |
| Short description | 80 characters |
| Full description | 4000 characters |
| Icon | 512x512 PNG, up to 1 MB |
| Feature graphic | 1024x500, no transparency |
| Phone screenshots | 2 to 8 |

- Also provide: category, contact email, privacy policy URL.
- Write what the app does, for whom, main features, what needs an account or payment.
- No "best", "#1", price claims in the icon, keyword lists or emoji spam.
- Screenshots come from the real app with no fabricated data.

Description template:
```text
[One sentence: what it does and for whom]

WHAT YOU CAN DO
- [Feature and benefit]
- [Feature and benefit]
- [Feature and benefit]

GOOD TO KNOW
- [Account, internet, price or limits]

Support: [email]
```

## 5. App Content Declarations
- Privacy policy (public URL, also reachable inside the app).
- Ads: yes or no.
- App access: working demo login and steps for any gated screen.
- Content rating questionnaire.
- Target audience and content (children bring stricter family rules).
- Data safety: every data type collected or shared, including by SDKs; encryption in transit; deletion.
- Account deletion: apps with account creation need in-app deletion and a web link.
- Financial features, health, news, government declarations where relevant.
- Sensitive permission declarations.

## 6. Data Safety Worksheet
| Data | Collected | Shared | Purpose | Optional | Deletable |
|---|---|---|---|---|---|
| Email | | | account | | |
| Photos | | | | | |
| Location | | | | | |
| Crash logs | | | diagnostics | | |
| Device IDs | | | | | |
Fill it from the code and SDK documentation, not memory.

## 7. Testing Tracks
- **Internal:** up to 100 testers, fast availability; smoke test.
- **Closed:** email lists or groups; the required 12-for-14 test happens here. A tester who leaves and rejoins restarts their count.
- **Open:** public beta.
- **Production:** staged rollout.

Running a good closed test:
- Recruit more than 12 (15 to 20) real people with Android phones.
- Send the opt-in link and a short task list.
- Collect feedback in one form; ship at least one fix and note it.
- When applying, answer about recruitment, engagement, feedback, audience, value and what changed. Review usually takes 7 days or less.

## 8. Technical Gates
- Signed release `.aab`, not debuggable.
- Target SDK requirement met.
- Edge-to-edge and large screen layouts checked.
- Pre-launch report reviewed.
- `assetlinks.json` includes the Play App Signing fingerprint for TWA or App Links.
- Digital goods sold in the app generally require Play Billing; physical goods and services use other payment. Check current regional rules.

## 9. Quality Policy
- The app must offer real function beyond a bare website wrapper.
- No crashes, dead buttons, placeholder text or "coming soon" screens.
- User-generated content needs terms, reporting, blocking and moderation.
- AI-generated content features need in-app reporting of offensive output.

## 10. Rejection Handling
1. Read the exact policy named and the evidence.
2. Reproduce it.
3. Fix app, listing and declarations together.
4. Raise `versionCode`, resubmit with a short factual note.
5. Appeal only if the decision is mistaken. Never open a new account to get around enforcement.

## 11. After Launch
- Staged rollout: 5% → 20% → 50% → 100%, halting on crash spikes.
- Watch Android vitals (crash and ANR rates).
- Reply to reviews politely without asking for rating changes.
- Calendar the yearly target API deadline (usually 31 August) and policy emails.

## 12. Pre-Submit Checklist
- [ ] Keystore backed up.
- [ ] versionCode increased.
- [ ] Demo account works.
- [ ] Privacy and deletion URLs open without login.
- [ ] Data safety matches the merged manifest and SDKs.
- [ ] Screenshots current.
- [ ] Release notes written.

## Gotchas
- **Production button disabled:** closed test requirement unmet.
- **"App access" rejection:** reviewer could not sign in; give permanent test credentials without one-time codes.
- **Lost upload key:** request a reset in Play Console.
- **Google sign-in fails only from Play:** add the Play signing SHA fingerprints to the provider.
- **Metadata rejection:** promotional wording or misleading images.
