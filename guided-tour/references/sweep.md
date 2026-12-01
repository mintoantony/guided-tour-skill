# The sweep script

`scripts/tours-sweep.mjs` is a runnable Playwright script. Unit tests cannot see layout, focus, network or
motion; the sweep can. It opens every screen as every role, starts the tour from the Tour button with the
keyboard, walks every step and reads the page. It never clicks anything in the app except the Tour button.

## Setting it up

1. Copy the script into the app (for example `qa/tours-sweep.mjs` or next to the end-to-end tests).
2. Make sure `playwright` resolves from there: `npm i -D playwright` and `npx playwright install chromium`.
   If the app already uses `@playwright/test`, import `chromium` from that instead.
3. Fill in `CONFIG`:
   - `roles`: every role, including the least privileged.
   - `screens`: every key of the tour table with a non-empty tour, and the path that opens it. Screens
     behind an id (`/orders/:id`) use a seeded record's path.
   - `selectors`: only if the Tour button does not use `data-tour-button` / `data-tour-start="page"`.
   - `ignoreRequests`: only for requests that happen all the time regardless of tours (a heartbeat). Do
     not use it to hide a request the tour causes.
4. Write `signIn(page, role)`. Use what the app offers for local development: a dev role switcher, seeded
   test accounts, a mock auth mode. Never real credentials, never a production URL. If there is no way to
   become each role locally, tell the user: that gap matters beyond tours.
   Feature flags that change a screen belong here too: read them from an environment variable in
   `signIn` and run the sweep once with the flags off and once with them on.
5. Replace `openScreen` if screens are not reachable by URL (click the navigation link instead).

## Running it

```bash
TOUR_APP=http://localhost:5173 node qa/tours-sweep.mjs
TOUR_ROLES=viewer TOUR_APP=http://localhost:5173 node qa/tours-sweep.mjs    # one role while fixing
```

Start the app first, with seeded or mock data. Exit code 0 means no findings, 1 means findings, 2 means the
sweep itself broke. It refuses to pass if it checked no step at all, because an empty sweep usually means
sign-in or a selector is wrong.

Output goes to `tours-sweep-out/` beside the script (the folder git-ignores itself): `report.md` with a
role × screen table, `results.json`, and a screenshot for each failing step.

## What it fails on

| Check | Why it matters |
|---|---|
| A step highlights nothing, or a zero-size or invisible element | The tour points at nothing |
| The highlighted element is left outside the viewport | The reader cannot see what is being explained |
| The popover is not fully inside the viewport (desktop and 360px) | Text or buttons are cut off |
| Focus is not inside the popover; Tab cannot reach Next | Keyboard users are stuck |
| A fetch/XHR/WebSocket/beacon starts while a tour runs | The tour promised to send nothing |
| The page scrolls sideways at 360px | Reflow failure (WCAG 1.4.10) |
| `driver-fade` on `<body>` under reduced motion | The tour animates for people who asked for none |
| Popover or overlay visible under print media | The tour would be printed over the page |
| The tour does not close on Done or on Escape, or focus does not return to the Tour button | Focus is lost |
| "Tour this page" disabled on a screen with no `data-tour-off` state | A tour that should exist is unreachable |
| The step count shown differs from the steps walked | A step was skipped mid-tour |
| An uncaught page error | Something broke while touring |

Scripts and stylesheets are not counted as requests: the tour library loads on demand, from the app's own
origin.

## Reading the report

- The **role × screen** table should match the tour plan the user approved: same screens per role, fewer
  steps for roles that see less.
- **Targets shown, per screen** lists which markers some role actually saw. Compare it with the tour table:
  a declared step that appears for no role is either dead (remove it) or needs data the seed does not have
  (say so in the report to the user).
- Fix findings in the screen or the tour data, not by loosening the sweep.

## What it does not cover

Screen-reader announcements (check by hand with one screen reader, once), translations beyond "a tour
runs" (the guard test covers completeness; a human covers quality), and colour contrast (check the
popover against the app's tokens when writing the CSS).
