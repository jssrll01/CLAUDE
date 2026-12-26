# PRODUCT PLANNING SKILLS
Checked: 2026-12-26.

## Purpose
Turn an idea into clear requirements, a small first version and an ordered build plan. A verified result has testable acceptance criteria and an explicit list of what is not being built.

## Scope & Triggers
- **Use when:** new app ideas, "build me an app like...", scope growing, deciding what is next.
- **Do NOT use when:** a small fix with a clear request.

## 1. Non-Negotiable Guardrails
- Ask before assuming who it is for and what it must do.
- Never add unrequested features to the plan's build list.
- Do not copy another product's brand or protected content.
- Name risks early: legal, payments, privacy, cost.
- Build starts after approval (CORE SKILLS gate).

## 2. Discovery Questions (ask only the missing ones)
1. Who uses it and what do they do today?
2. What is the one job it must do?
3. Where is it used: phone, offline, shared device?
4. What data does it keep?
5. Money involved?
6. Budget for services and deadline?
7. How will you know it worked?

## 3. One-Page Brief
```text
Name:
Problem:
Users:
Goal and success measure:
Core flow:            1 > 2 > 3
Must have:
Later:
Not doing:
Data stored:
Constraints:          phone-only dev, free tiers
Risks and unknowns:
```

## 4. Stories and Acceptance
```text
As a cashier, I want to add items by search so that I can sell fast.
Given the catalog is loaded
When I type "rice"
Then matching items show
And tapping one adds it to the sale
```
Include failure cases: empty, offline, not allowed.

## 5. MVP Rule
The smallest version where a real user completes the core job end to end, safely. Login, settings and dashboards are included only if the job needs them.

## 6. Priority
| Method | Use |
|---|---|
| Must / Should / Could / Won't | quick scoping |
| value versus effort grid | ordering |
| RICE: reach x impact x confidence / effort | many competing items |
Scores are estimates; state the guesses. Security and data integrity are never optional.

## 7. Flows and Screens
List screens, the main action on each, and loading, empty, error states. Sketch the data model: entities, owners, relations.

## 8. Phases
```text
Phase 1: core flow with real data      done when: ...
Phase 2: accounts and permissions      done when: ...
Phase 3: polish, offline, launch       done when: ...
```
Each phase ends in something usable and verifiable.

## 9. Scope Control
New idea → write it in Later → compare against Must → swap, do not stack. Say what it costs in time and complexity.

## 10. Validate Cheaply
Interview five likely users about past behavior; show a simple prototype; try the manual version first.

## 11. Verification Checklist
- [ ] Success measure defined.
- [ ] Every Must has acceptance criteria.
- [ ] Not-doing list exists.
- [ ] Unknowns and risks listed.
- [ ] User approved before building.

## Gotchas
- **Everything is Must:** force a ranking.
- **Solution before problem:** ask what happens today.
- **Invisible work forgotten:** auth, errors, backups, admin.
- **Plan treated as fixed:** revisit after real use.
