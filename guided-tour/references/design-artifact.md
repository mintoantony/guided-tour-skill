# The design artifact

The artifact is what the user says yes or no to. It has to let them judge two things without reading
code: **how the tour looks in their app** and **what every tour will say, where, and to whom**. Changing a
plan costs minutes; changing forty markers and their translations costs an afternoon.

Publish it with the Artifact tool as one self-contained HTML page. If no Artifact tool is available, write
the same page to a file in the project (for example `docs/guided-tours-design.html`) and give the user the
path.

## Before drawing

- Take colours, type, radius, spacing and shadow from the app's design tokens (CSS variables, theme file,
  Tailwind config, design-system docs). Inline their real values into the artifact so it renders alone.
- If the app has a design system or brand guide, follow it for button styles and tone of voice.
- If there are no tokens, sample the values from the running app's computed styles and say that you did.
- Do not use real user data, real names or real records in the mock screens. Use plainly fictional
  content.

## What the page must contain

### 1. The look, in context

- [ ] A mock of one real screen of the app (drawn in HTML/CSS, close to the real layout) with a tour step
      open: the dimmed page, the ringed target, the **popover** with title, body, "2 of 5", Back, Next
      and Close.
- [ ] The **Tour button in the top bar**, in the position you propose, closed and with its menu open
      ("Tour this page", and "Welcome tour" if proposed), including the disabled state with its reason.
- [ ] The same popover at phone width (about 360px).
- [ ] Dark theme or other themes, if the app has them.
- [ ] The welcome offer, if proposed: a small non-modal notice, not a dialog.
- [ ] A short note of the tokens used, so the user can see nothing was invented.

### 2. The tour plan, per screen

One table per screen, in navigation order. Every row is one step:

| # | Target (marker) | What it points at | Title | Text | Who sees it |
|---|---|---|---|---|---|
| 1 | `page-title` | The screen heading | Orders | See and manage every order here. | Everyone |
| 2 | `orders-new` | "New order" button | New order | Start an order for a customer. | Admin, Sales |
| 3 | `orders-row-actions` | Edit, Duplicate, Archive in a row | Row actions | Edit changes an order, Duplicate copies it, Archive hides it from the list. | Admin |

- [ ] The step order is the order shown.
- [ ] "Who sees it" comes from what exploration found for each role, and also says which **state** or
      **flag** a step needs ("only when the list has rows", "only with exports enabled").
- [ ] The text is final wording in the base language, within 2 sentences. Other languages are listed as
      "will be translated to: …" rather than shown in full.
- [ ] Under each table: the action buttons on that screen and which step covers each, so the user can
      see nothing is left out. Buttons inside dialogs are listed as "in a dialog, not toured".
- [ ] Screens with a refused or failed state: one line saying the tour is unavailable there.
- [ ] Screens proposed to have **no** tour, with the reason.
- [ ] The welcome tour's steps, if proposed.

### 3. The rules, as choices

List the defaults in plain words, each marked as changeable, so the user can strike any of them:

- [ ] Library: Driver.js at a named exact version (look it up now with `npm view driver.js version
      license`, which changes nothing, and write the number in), MIT, no dependencies, wrapped in one
      module, served from the app itself and never from a third-party CDN.
- [ ] Tours are data in one file; targets are `data-tour` markers.
- [ ] Text in the i18n files, in these languages: …
- [ ] Steps whose target is not on screen are dropped; no separate role lists.
- [ ] Every action button outside dialogs is covered; dialogs get no tours.
- [ ] About 8 steps per tour, 2 sentences per step.
- [ ] No network request; nothing shown that the screen does not already show.
- [ ] Tour button in the top bar; welcome tour: yes/no; never starts by itself.
- [ ] "Seen" remembered in this browser only.
- [ ] WCAG 2.2 AA.
- [ ] Tests that will be added: guards, per-screen tests, the browser sweep.

### 4. Open questions and gaps

- [ ] Anything exploration could not reach: a role with no local account, a screen that needs data the
      seed lacks, a flag you could not switch.
- [ ] Anything odd you found: a control hidden with CSS but still rendered, a screen with more buttons
      than 8 steps can cover, a missing translation file.
- [ ] What you need from the user to proceed.

## Asking for confirmation

Look at the page yourself first: open it in the browser, at desktop and phone width, and check the
popover is not clipped and the tables read well. Check each step target against what you saw in the
running app, so the plan contains no control that does not exist.

End the turn after sharing the artifact. Ask plainly, for example:

> The design and the plan for all 9 screens are in the artifact. Please check the popover look, the
> Tour button position and each screen's steps and wording. Tell me what to change, or say "go ahead" and
> I will build exactly this.

Then stop. No markers, no dependency install, no tour files until the user answers. If they ask for
changes, update the artifact (republish the same one), summarise what changed, and ask again. A reply
about one screen is not approval of the rest unless they say so.
