# LANDING PAGE CONVERSION SKILLS
Checked: 2026-12-26.

## Purpose
Structure a page so a visitor understands the offer, believes it for real reasons and takes one clear action. A verified result makes no unsupported claim and loads fast on a phone.

## Scope & Triggers
- **Use when:** product, service, app or campaign pages; low sign-ups or inquiries.
- **Do NOT use when:** app screens, portfolio (PORTFOLIO SITE).

## 1. Non-Negotiable Guardrails
- One primary goal per page.
- Proof is real: no invented testimonials, counts, logos, ratings or awards.
- No fake timers or fake stock.
- Total price and conditions are visible before commitment.
- Consent and privacy notice for any collected data.

## 2. Ask Before Writing
Who is it for? What problem? What is the offer? What action? What real proof exists? What objections do buyers raise?
Missing proof stays missing; use a clearly labeled placeholder for the owner to fill, never fabricated text.

## 3. Structure
| Section | Job |
|---|---|
| hero | what it is, for whom, main benefit, primary action, real product image |
| problem | show understanding, briefly |
| how it works | three steps |
| benefits | outcome first, feature second |
| proof | real reviews with permission, real numbers, samples |
| pricing | plans, inclusions, limits |
| objections | FAQ |
| trust | contact, location, refund and privacy links |
| final call | repeat the action |
Cut sections with nothing true to say.

## 4. Hero Formula
```text
Headline:  [Outcome] for [audience]
Subline:   How it works in one sentence.
Button:    [Verb + what they get]
Note:      real condition, e.g. "Free for 14 days. No card needed." (only if true)
```
Test: can a stranger say what you sell after five seconds?

## 5. Calls to Action
- Same wording for the same action.
- One primary style; secondary is quieter.
- Visible on the first screen; repeated after proof and at the end.
- Sticky bottom button on phones must not cover content.

## 6. Forms
Ask the minimum. Inline errors. Clear next step after sending. Spam protection with a honeypot plus server rate limit.
```html
<form action="/api/inquiry" method="post">
  <label for="name">Name</label>
  <input id="name" name="name" autocomplete="name" required>
  <label for="mobile">Mobile number</label>
  <input id="mobile" name="mobile" type="tel" autocomplete="tel" required>
  <input name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
  <button type="submit">Request a quote</button>
</form>
```

## 7. Performance and SEO
- Static output (ASTRO), optimized hero image, little JavaScript.
- Targets at the 75th percentile: LCP under 2.5 s, INP under 200 ms, CLS under 0.1.
- Title, description, social image, one `h1`.

## 8. Design
Follow the project's design files; strong hierarchy, real screenshots, generous space, no generic gradient blobs.

## 9. Measure and Improve
Track view, button click, form start, form success. Change one thing at a time; with low traffic, talk to five users instead of running A/B tests.

## 10. Verification Checklist
- [ ] Every claim has a source the owner can show.
- [ ] Form works end to end and notifies someone.
- [ ] Good at 360px.
- [ ] Links, privacy and contact work.

## Gotchas
- **Clever headline, unclear offer:** say what it is.
- **Many competing buttons:** nothing gets clicked.
- **Autoplay video hero:** slow on mobile data.
- **Success message without saving:** inquiries lost.
