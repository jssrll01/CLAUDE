# LOCALIZATION SKILLS
Checked: 2026-12-26.

## Purpose
Ship interfaces in English and Filipino with correct formats, natural wording and layouts that fit longer text. A verified result has no hard-coded strings and no missing keys.

## Scope & Triggers
- **Use when:** bilingual apps, Filipino or Taglish copy, currency and date formats, language switcher.
- **Do NOT use when:** microcopy quality in one language only (UX WRITING).

## 1. Non-Negotiable Guardrails
- No user-facing strings inside components.
- Never build sentences by concatenating pieces.
- Currency is data: changing language never converts money.
- Let the user choose the language; do not force it from location.
- Do not machine translate legal, medical or payment text without human review.
- Set `lang` on the document.

## 2. Structure
```text
src/i18n/en.js
src/i18n/fil.js
src/i18n/index.js
```
```js
export const en = {
  "cart.title": "Your cart",
  "cart.empty": "Your cart is empty",
  "cart.items": { one: "{count} item", other: "{count} items" },
  "order.save": "Save order",
  "greet": "Hello, {name}",
};
export const fil = {
  "cart.title": "Iyong cart",
  "cart.empty": "Walang laman ang cart mo",
  "cart.items": { one: "{count} item", other: "{count} items" },
  "order.save": "I-save ang order",
  "greet": "Kumusta, {name}",
};
```

## 3. Lookup
```js
const locales = { en: "en-PH", fil: "fil-PH" };

export function createT(dicts, lang) {
  const plural = new Intl.PluralRules(locales[lang]);
  return (key, vars = {}) => {
    let entry = dicts[lang]?.[key] ?? dicts.en[key] ?? key;
    if (typeof entry === "object") entry = entry[plural.select(vars.count)] ?? entry.other;
    return entry.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
  };
}
```
- Filipino plural categories differ from English; let `Intl.PluralRules` pick.
- Larger apps: `i18next` / `react-i18next`, `vue-i18n`, Paraglide, or `next-intl`.

## 4. Formats
```js
export const peso = (centavos, lang = "en") =>
  new Intl.NumberFormat(locales[lang], { style: "currency", currency: "PHP" }).format(centavos / 100);
export const day = (date, lang = "en") =>
  new Intl.DateTimeFormat(locales[lang], { dateStyle: "long", timeZone: "Asia/Manila" }).format(date);
```
- Also `Intl.RelativeTimeFormat`, `Intl.ListFormat`, `Intl.Collator` for sorting `ñ`.
- Phone: accept `09171234567` and `+639171234567`, store one form.
- Names: do not require a middle name; allow spaces, `ñ`, suffixes.

## 5. Writing Filipino
- Everyday Filipino, not formal textbook terms. Common tech words stay: "i-download", "password", "order", "cart".
- Hyphenate prefix plus English word: `mag-log in`, `i-save`, `na-cancel`.
- Use `po` consistently or not at all, matching the brand voice.
- "Ng" for possession or object; "nang" for manner and "when".
- Keep one term per concept in a glossary.
| English | Filipino UI |
|---|---|
| Sign in | Mag-sign in |
| Save | I-save |
| Cancel | Kanselahin |
| Try again | Subukan ulit |
| Search | Maghanap |
| Settings | Settings |
Have a native speaker review before launch.

## 6. Layout
- Translations can be much longer; no fixed-width buttons.
- Allow wrapping; test the longest language at 320px.
- No text inside images.
- For right-to-left languages later, use logical CSS properties.

## 7. Switcher
Show languages in their own names (English, Filipino); no flags. Save the choice; default from `navigator.languages`.

## 8. Missing Keys Check
```js
const missing = Object.keys(en).filter((k) => !(k in fil));
if (missing.length) throw new Error("Missing Filipino keys: " + missing.join(", "));
```
Run in tests or the build.

## 9. SEO
Separate URLs per language with `hreflang` when pages are public.

## 10. Verification Checklist
- [ ] Switch language on every screen including errors and emails.
- [ ] No raw keys or mixed languages.
- [ ] Money and dates correct in both.
- [ ] Choice survives reload.

## Gotchas
- **English error from the server:** return codes, translate on the client.
- **Gender or order assumptions:** whole sentences per language.
- **Format changes in tests:** `Intl` output varies by engine; test meaning, not exact spacing.
