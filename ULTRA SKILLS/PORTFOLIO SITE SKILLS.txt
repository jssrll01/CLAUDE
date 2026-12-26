# PORTFOLIO SITE SKILLS
Checked: 2026-12-26.

## Purpose
Present projects and skills so a client or employer quickly sees what you can do and how to reach you. A verified result shows only true work with working links.

## Scope & Triggers
- **Use when:** developer, designer or freelancer portfolios and resumes online.
- **Do NOT use when:** product sales pages (LANDING PAGE CONVERSION).

## 1. Non-Negotiable Guardrails
- Only real projects, roles and results.
- Permission before showing client work; hide private data in screenshots.
- No invented testimonials or skill percentages.
- No home address; use a contact form or professional email.
- Never expose secrets in linked repositories.

## 2. Gather First
Name, role, target audience, 3 to 6 best projects, your part in each, links, screenshots, contact, resume file. Ask; do not invent.

## 3. Structure
| Section | Content |
|---|---|
| intro | who, what you build, one action |
| selected work | cards linking to case studies |
| skills | grouped, with where you used them |
| about | short, human |
| contact | email, form, profiles |

## 4. Case Study Template
```text
Title and one-line summary
Role, time frame, stack
Problem:    who needed what
Constraints: phone-only development, budget, time
What I did:  key decisions and why
Result:      what works now; real numbers only
Screens:     captioned images
Links:       live demo, code
Next:        what you would improve
```

## 5. Data-Driven Cards
```js
export const projects = [
  { slug: "expense-tracker", title: "Expense tracker", summary: "Offline money log in pesos.", stack: ["React", "Vite", "PWA"], image: "/work/expense.webp", live: null, code: null },
];
```
```jsx
function ProjectCard({ p }) {
  return (
    <article>
      <img src={p.image} alt={`${p.title} main screen`} width="800" height="500" loading="lazy" />
      <h3><a href={`/work/${p.slug}`}>{p.title}</a></h3>
      <p>{p.summary}</p>
      <ul>{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      {p.live && <a href={p.live}>Live demo</a>}
      {p.code && <a href={p.code}>Code</a>}
    </article>
  );
}
```

## 6. Design
- Work is the hero; calm layout, strong type.
- Consistent screenshot framing and size.
- Readable on phones; dark mode optional.
- Motion is subtle and respects reduced motion.

## 7. Skills Display
Group by Frontend, Backend, Tools. Link each to a project. Skip percentage bars.

## 8. SEO and Sharing
Own title per page, description, social preview image, `Person` structured data with true facts, sitemap.

## 9. Hosting
Static (ASTRO or Vite) on Cloudflare, Netlify, Vercel or GitHub Pages; custom domain per DOMAIN & DNS.

## 10. Maintenance
Check demos monthly; remove dead ones; note paused demos honestly.

## 11. Verification Checklist
- [ ] All links open.
- [ ] Contact message reaches you.
- [ ] Images optimized with alt text.
- [ ] Reader finds your best project in under 30 seconds.

## Gotchas
- **Every project listed:** show the best.
- **Tutorial clones presented as original:** say what you changed.
- **Demo needs login:** provide a demo account or video.
- **Heavy animation intro:** visitors leave.
