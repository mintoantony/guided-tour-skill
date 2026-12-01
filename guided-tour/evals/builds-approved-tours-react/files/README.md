# Shelfwise

A small stock-room app for a fictional hardware shop. Demo data only, held in memory: there is no backend
and nothing is saved between reloads.

## Run

    npm install
    npm run dev        # http://localhost:5173
    npm test           # vitest
    npm run typecheck

## Screens

| Screen | Hash route | What it is for |
|---|---|---|
| Items | `#/items` | The stock list: search, add, edit, archive, export |
| Reports | `#/reports` | Stock value per category for a period |
| Settings | `#/settings` | Shop name and low-stock threshold (managers only) |

Screen ids live in `src/routes.ts`.

## Roles

- **viewer**: can read Items and Reports. Cannot add, edit or archive. Settings shows "not permitted".
- **manager**: everything.

There is no sign-in in the demo. Pick the role with the switcher in the top bar, or open
`http://localhost:5173/?role=viewer` (or `manager`). The choice is kept in `localStorage`.

## Feature flag

`?flags=csv` turns on "Download CSV" on Reports (kept in `localStorage` under `flags`; `?flags=` clears it).

## Languages

English and French, in `src/i18n/en.json` and `src/i18n/fr.json`. Use `t('key')` from `src/i18n`. The
language switcher is in the top bar. Every visible string must be in both files.

## Design tokens

`src/tokens.css` holds every colour, radius, space and font value. Do not hard-code colours elsewhere.
