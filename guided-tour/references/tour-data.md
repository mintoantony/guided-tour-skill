# The tour-data pattern

Tours are a table, not code. One file holds every tour; screens only carry markers. This is what makes the
guard tests possible: a test can read the table and the source and prove they agree.

## The table

```ts
// src/tour/tours.ts
import type { ScreenId } from '../routes'; // ADAPT: the app's own union of screens / routes / views

export interface TourStep {
  /** The data-tour value of the element to highlight, or the reserved 'page-title'. */
  marker: string;
  /** Keys in the app's i18n files. Never literal text. */
  titleKey: string;
  bodyKey: string;
}

// A full record: add a screen without a tour and the typecheck fails.
export const SCREEN_TOURS: Record<ScreenId, TourStep[]> = {
  orders: [
    { marker: 'page-title', titleKey: 'tour.orders.pageTitle.title', bodyKey: 'tour.orders.pageTitle.body' },
    { marker: 'orders-new', titleKey: 'tour.orders.new.title', bodyKey: 'tour.orders.new.body' },
    { marker: 'orders-filters', titleKey: 'tour.orders.filters.title', bodyKey: 'tour.orders.filters.body' },
    { marker: 'orders-table', titleKey: 'tour.orders.table.title', bodyKey: 'tour.orders.table.body' },
    { marker: 'orders-row-actions', titleKey: 'tour.orders.rowActions.title', bodyKey: 'tour.orders.rowActions.body' },
  ],
  // ...one entry per screen
};

/** Optional welcome tour of the shell (navigation, help, language, account, the Tour button). */
export const WELCOME_TOUR: TourStep[] = [/* markers live in the shell, named welcome-* */];
/** Bump when the welcome tour changes enough to be worth offering again. */
export const WELCOME_VERSION = 1;
```

- **Finding `ScreenId`.** Use whatever the app already has: a route-name union, `keyof typeof routes`, an
  enum of views. If nothing exists, derive one from the router table rather than writing a second list by
  hand. In plain JavaScript there is no typecheck, so the guard test compares the table's keys with the
  route list instead (see `guard-tests.md`).
- **A screen that truly should have no tour** (a sign-in page, an error page) gets an empty array, and the
  Tour button does not offer "Tour this page" for an empty tour. The record stays full, so the decision is
  visible in one place.
- **If the i18n library types its keys**, type `titleKey` and `bodyKey` with that type: a typo then fails the
  typecheck too.

## Markers

- `data-tour="<screen>-<name>"`, lower case, hyphenated, unique in the app.
- The screen heading needs no attribute: the reserved marker `page-title` resolves to it. A screen tour
  starts there, so step 1 always says what the screen is for.
- Never target a CSS class, an id that styling owns, or a test id. Classes change when the design changes;
  a `data-tour` attribute changes only when someone means to change a tour.
- A marker adds no behaviour, style or accessible name. Removing a marked element removes its step and
  nothing else.
- Put the marker on the smallest element that contains the whole thing being explained (the toolbar, not
  one button of three; the table, not a row). For repeating content such as row actions, mark the first
  instance only, so the value stays unique.
- A shared component used by several screens takes the marker as a prop from the screen; the component
  itself stays tour-free.

## The one rule that handles role, permission, state and flags

Before a tour starts, the engine drops every step whose target is missing or has zero size. So:

- a button a role may not use is not rendered → its step is not shown to that role;
- an empty list hides its table → the table step goes, the "create your first" step stays;
- a feature behind a flag is off → its steps go.

No step carries a `roles: [...]` list or a flag name. That would be a second copy of the app's permission
logic, and second copies drift. It would also put text about features into the page for people who may not
see those features. The tour reveals exactly what the screen already shows.

Two things follow:

- **Refused and failed states.** When a screen shows "you do not have access" or "could not load", its
  container carries `data-tour-off`. The engine starts no tour there and the Tour button shows "Tour this
  page" as disabled with a visible reason. Without this the page-title step alone would survive and the
  tour would be one useless step.
- **Hidden is not absent.** If the app hides a forbidden control with CSS but still renders it at full
  size, the rule cannot see that. Find such cases during exploration and either fix the screen to not
  render the control or raise it with the user.

## Which steps a screen gets

1. The page title: what this screen is for.
2. Landmarks, in reading order: filters, the main table or form, summary panels.
3. **Every action button outside dialogs.** A person should finish the tour knowing what each button on
   the screen does. Buttons that sit together (a toolbar, a row's actions) share one step whose text names
   each button. Navigation links and controls inside dialogs are not covered: a dialog is a task in
   progress, and a tour on top of it is an interruption.
4. States worth a sentence when they appear (an "awaiting approval" banner, an empty-state prompt).

Limits: **about 8 steps per tour** (people abandon long tours) and **at most 2 sentences per step** (a
popover is not a manual). If a screen needs more than 8, group harder; if it still does, the screen
probably deserves a second look, and the user decides.

## Text

- All text lives in the app's i18n files, in every language the app ships, under one `tour` namespace:
  `tour.<screen>.<step>.title|body`, plus `tour.chrome.*` for Next, Back, Done, Close, the progress line
  (`{{current}} of {{total}}`, with the tokens kept in every language), the Tour button and its menu.
- Plain fixed text only: no interpolation, no HTML, no live values. A step says what a control is for, not
  what it currently holds, so a tour can never leak data.
- Use the words the screen uses. If the button says "Archive", the step says "Archive", in each language.
- Translations you write yourself are drafts. Say so in the report so a speaker of each language can check
  them.
- If the app has no i18n at all, keep the same shape with one language file (`tour/text.ts` exporting a
  flat key → string object) so adding a language later changes no tour.

## Remembering "seen"

Only the welcome tour is remembered, only in `localStorage`, and storage is allowed to fail (private
mode, blocked storage, quota):

```ts
// src/tour/seen.ts
import { WELCOME_VERSION } from './tours';

const KEY = 'app.tour.welcome'; // ADAPT: prefix with the app's name

export function welcomeSeen(): boolean {
  try {
    const stored = Number(window.localStorage.getItem(KEY));
    return Number.isFinite(stored) && stored >= WELCOME_VERSION;
  } catch {
    return false;
  }
}

export function markWelcomeSeen(): void {
  try {
    window.localStorage.setItem(KEY, String(WELCOME_VERSION));
  } catch {
    /* not remembered: the offer may show again, which is harmless */
  }
}
```

No server call, no cookie, no analytics event. "Seen" per browser is good enough, and it keeps the promise
that the tour makes no network request.
