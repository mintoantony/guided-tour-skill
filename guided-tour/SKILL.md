---
name: guided-tour
description: Build, fix or extend guided tours inside a web app - product tours, onboarding walkthroughs, in-app walkthroughs, feature tours, coach marks, spotlight or step-by-step popovers that highlight parts of a screen and explain them, a "Show me around" or "Tour this page" button, Driver.js tours (also when Intro.js, Shepherd or Joyride is mentioned). Invoke this skill FIRST, before reading or exploring the project, for any request about showing users around the UI from within the app itself, including "users get lost, make the app point at things and explain them", announcing new features on a screen, tours that differ by role, and existing tours that are broken, point at nothing or lack translations. For React, Vue, Svelte, Angular or plain JS. It reads the docs, explores every screen as every role, shows a design and tour plan and waits for a yes, then builds translated, accessible (WCAG 2.2 AA) tours with guard tests and a browser sweep. Not for written docs, videos, signup wizards, single tooltips or modals.
---

# Guided tour

Build guided tours for a web app that stay correct as the app changes: every step points at something
real, says something true, in the user's language, to someone who is allowed to see it.

Tours go wrong in predictable ways. They point at a button that was renamed. They tell a viewer about an
admin feature. They cover half the screen's buttons. They trap keyboard users. This workflow exists to
prevent each of those, so follow the phases in order.

```
1 Read docs → 2 Explore the app → 3 Design ──■ STOP: user confirms ■──→ 4 Build → 5 Prove → 6 Report
```

> ## ■ The confirmation stop
>
> After phase 3 you **end your turn and wait**. Before the user has confirmed the design artifact and
> the tour plan, do not install Driver.js, do not add `data-tour` markers, do not create tour files, do
> not touch i18n files. Phases 1 to 3 change nothing in the app.
>
> This holds even when the request sounds like "just add it": the user has not yet seen which steps,
> which words and which roles you have in mind, and that is what they are approving. The only exception
> is a user who has already approved a plan for this app (they hand you one, or say the earlier design
> stands). Then say which plan you are building from and continue at phase 4.

## Phase 1: Read the docs first

Read before running anything: the README, spec or design docs, the user guide or help pages, the route or
screen list, the i18n files, the design tokens or theme. Build a map and keep it in the conversation:

- **Screens**: id, route, what it is for.
- **Roles and permissions**: who can open which screen and do what on it.
- **Feature flags** and states that change what a screen shows.
- **Languages** the app ships and how text is looked up.
- **Design tokens / design system**: colours, type, radius, spacing, existing menu and button components.
- **Stack** (React, Vue, Svelte, Angular, plain JS; SSR or not), **test runner**, linters, how to run the
  app locally and how to become each role locally (seed users, dev switcher, mock auth).

The docs tell you what the product means by each screen, which the code alone does not. Where docs and
code disagree, note it and trust the running app.

## Phase 2: Try the functionality

Run the app locally (or find out how and ask the user to start it) and walk **each screen as each
available role** in a real browser, using Playwright or a browser MCP tool. For each screen write down:

- the landmarks (heading, filters, tables, forms, panels);
- **every action button outside dialogs**, with its label;
- what changes by role, by empty state, by error or refused state, and by flag.

Two hard limits while exploring:

- **Never sign in with real credentials the user did not give you.** Use seeded, demo or mock accounts. If
  a role has no local account, record it as a gap; do not work around it.
- **Never submit or change data.** Open, look, read. Do not press Save, Delete, Send or anything that
  writes. Opening a dialog to see what it contains is fine; cancel out of it.

If the app cannot be run, say so, build the map from the source instead, and mark the plan as "not seen
running" so the user knows what was not verified.

## Phase 3: Design and confirm

1. Read `references/design-artifact.md` and produce the design artifact with the Artifact tool, using
   the user's design system or tokens where they exist. It must show:
   - the **popover** and the **Tour button in context** (in a mock of a real screen);
   - a **per-screen tour plan**: the steps, their order, each step's target, each step's text, and which
     role sees it.
2. List the default rules below as choices the user can change.
3. Show it to the user and **stop until they confirm**. Apply their changes, republish, and confirm again
   if needed.

### Default rules (each one the user may change at confirmation)

| Rule | Why |
|---|---|
| **Tours are data.** One tour map keyed by screen; in typed code a full record, so a screen without a tour fails the typecheck. Each step has a stable `data-tour="<screen>-<name>"` marker and text keys. Never CSS-class selectors. | Classes change with styling; a table can be tested against the source |
| **Text lives in the app's i18n files**, in every language the app has. Never hard-coded. | A tour in the wrong language is worse than none |
| **A step whose target is missing or zero-size is dropped.** Role, permission, empty state and flags follow from that alone. A `data-tour-off` attribute marks refused or failed states. | The tour never points at nothing and never duplicates permission logic |
| **Every action button outside dialogs is covered** by a step. Buttons that sit together share one step whose text names each. Dialogs get no tours. | The reader ends up knowing what every button does |
| **About 8 steps per tour, at most 2 sentences per step.** | Long tours are abandoned |
| **No network request**, and nothing revealed that the user cannot already see. | Safe to ship anywhere; cannot leak |
| **A Tour button in the top bar** with "Tour this page" and an optional welcome tour. Tours never start by themselves. | Help where people look for it, on their terms |
| **"Seen" is remembered in `localStorage` only**, wrapped in try/catch. | No server state; storage may be blocked |
| **WCAG 2.2 AA**: keyboard operation, focus return, Escape to close, live announcements, `prefers-reduced-motion`, popover hidden in print. | A tour is a modal layer over someone's work |

## Phase 4: Build

Build exactly what was confirmed. Use **Driver.js** (MIT, no dependencies), **pinned to an exact version**,
wrapped in **one small module** so that no screen imports it directly.

1. Read `references/driver-integration.md` (the section for this stack) and install the library.
2. Copy `assets/tour-engine.ts` and `assets/tour-engine.css` into the app and adapt the marked lines to the
   app's tokens and i18n. Follow the app's existing file layout and naming.
3. Read `references/tour-data.md`; write the tour map, the markers on each screen, the `data-tour-off`
   states, and the text in **every** language file.
4. Add the Tour button to the top bar using the app's own button and menu components.
5. Go through `references/accessibility.md` as you build, not after.

Keep to the app's conventions (lint rules, formatting, folder structure). Add nothing the plan did not
include.

## Phase 5: Prove it

Read `references/guard-tests.md` and `references/sweep.md`, then add and run:

- **Guard tests**: markers checked both ways (every marker in the tours exists in the source, and the
  reverse), translations complete, step and sentence limits, one importer of Driver.js.
- **A per-screen test** for presence and absence of steps by role and state, plus the check that every
  action button outside dialogs is covered.
- **The Playwright sweep**: copy `scripts/tours-sweep.mjs`, fill in its `CONFIG` and `signIn`, and run it
  against the local app. It walks every screen for every role and fails on a step pointing at nothing, a
  request sent during a tour, and animation under reduced motion.
- **The app's own test suite and linters.** Everything that passed before must still pass.

Fix what fails in the screens or the tour data. Do not loosen a check to get a pass; if a check is wrong
for this app, say so and let the user decide.

## Phase 6: Report

Tell the user, briefly and exactly:

- **Covered**: screens and roles with tours, step counts, languages.
- **Skipped, and why**: screens without tours, roles you could not sign in as, states you could not
  reach, buttons on an allow-list, checks not run.
- **Results**: guard tests, per-screen tests, the sweep (roles × screens, findings), the app's own suite
  and linters, with real numbers. If something fails or was not run, say that plainly.
- **For a human**: translations you drafted that need a speaker's check, one screen-reader pass,
  anything the user decided against the defaults.

## Reference files

| File | Read it when |
|---|---|
| `references/design-artifact.md` | Phase 3, before making the artifact |
| `references/driver-integration.md` | Phase 4: install, the engine, the Tour button; React, Vue, Svelte, plain JS, Angular |
| `references/tour-data.md` | Phase 4: the tour map, markers, text, "seen" |
| `references/accessibility.md` | Phase 4 and before reporting |
| `references/guard-tests.md` | Phase 5: guard, per-screen and coverage test templates |
| `references/sweep.md` | Phase 5: configuring and running the sweep |
| `assets/tour-engine.ts`, `assets/tour-engine.css` | Phase 4: copy into the app |
| `scripts/tours-sweep.mjs` | Phase 5: copy into the app |

## Working on existing tours

When the app already has tours (built this way or not), still do phases 1 and 2 for the screens involved,
show the changed plan and wait for a yes, then build and prove. If the existing tours use another library
or CSS selectors, propose the migration in the plan rather than doing it silently.
