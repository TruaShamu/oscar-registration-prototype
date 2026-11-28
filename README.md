# OSCAR Registration — High-Fidelity Prototype

**Try it:** https://truashamu.github.io/oscar-registration-prototype/

Team Schmoopie, CS 6750. A clickable prototype that combines the round 1 **Holds Section** and **One-Step Registration** designs. All courses and records are fictional; nothing is submitted.

## What it addresses (round 1 evaluation themes)

| Theme | Feature |
|---|---|
| Combine Holds + One-Step | One "Register for Classes" page: holds panel ("Before you register") above course search. Registration Rehearsal was dropped: showing holds and eligibility up front answers "will I be blocked?" without a separate simulation. |
| Restrictions aren't explained | Every blocked class has **How to fix** → what's required, your record, how to fix |
| Actionable next steps, clear statuses | Holds have working actions (**Pay $245.00**, **Complete advising form**) and visible states: *Blocks registration → Processing / Waiting on office → Resolved*. Override requests show *Waiting on …*. Each hold names the office that handles it, with its email and phone, instead of a vague contact button. |

## Run locally

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # registration-rule unit tests
npm run build      # static site in dist/
```

## Live site

https://truashamu.github.io/oscar-registration-prototype/

Pushing to `main` rebuilds and redeploys it automatically (`.github/workflows/deploy.yml`).

## Demo script (video / final evaluation tasks)

1. **Find out why you can't register.** Click *Resolve holds first* on any class → jumps to *Before you register*.
2. **Resolve the financial hold.** *Pay $245.00* → confirm → *Processing payment* → *Resolved* (~2 s).
3. **Resolve the advising hold.** *Complete advising form* → tick the checkbox → submit → *Waiting on Graduate Advising* → *Resolved* (~5 s). Banner turns green.
4. **Register.** *Register* on Intro to Machine Learning → *Confirm registration* → appears in Summary.
5. **Understand a block.** *How to fix* on Advanced Intelligent Systems → missing prerequisite CS 6101 (now shows you're registered for it).
6. **Request an override.** *How to fix* on Data Visualization for Analytics → *Request major restriction override* → *Override requested*.
7. **Waitlist.** *Join waitlist* on Human-Computer Interaction → *Waitlisted #25*.

*Reset demo* (bottom right) restores the starting state. Refreshing the page also resets it.

## Code

- `src/data.ts` — fictional student, holds, and courses
- `src/state.ts` — registration rules (pure reducer; tested in `src/state.test.ts`)
- `src/App.tsx` — UI
