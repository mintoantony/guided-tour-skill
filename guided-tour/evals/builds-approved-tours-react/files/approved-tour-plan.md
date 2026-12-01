# Shelfwise guided tours: approved plan

Approved by the product owner. Build exactly this.

## Decisions

- Library: Driver.js, exact version pinned, behind one wrapper module.
- All default rules accepted (tours as data, `data-tour` markers, text in the i18n files, steps without a
  target on screen are dropped, every action button outside dialogs covered, no network request,
  localStorage only, WCAG 2.2 AA).
- Languages: English and French.
- A "Tour" button in the top bar, right of the language switcher, with one menu item: "Tour this page".
- No welcome tour.
- Popover uses the tokens in `src/tokens.css` (brand colour for the primary button).

## Items

| # | Marker | Points at | Title | Text | Who sees it |
|---|---|---|---|---|---|
| 1 | `page-title` | Heading | Items | This is the stock list. Every item the shop holds is here. | Everyone |
| 2 | `items-search` | Search box | Search | Type part of a name to narrow the list. | Everyone |
| 3 | `items-add` | "Add item" button | Add item | Add a new item to the stock list. | Manager |
| 4 | `items-export` | "Export list" button | Export list | Print or save the list as it is shown now. | Everyone |
| 5 | `items-table` | The table | The list | Each row shows an item, its category and how many are in stock. | Everyone, when the list has rows |
| 6 | `items-row-actions` | Edit and Archive in the first row | Row actions | Edit changes an item. Archive removes it from the list. | Manager, when the list has rows |

The "Add item" dialog gets no tour.

## Reports

| # | Marker | Points at | Title | Text | Who sees it |
|---|---|---|---|---|---|
| 1 | `page-title` | Heading | Reports | See what the stock is worth, by category. | Everyone |
| 2 | `reports-period` | Period select | Period | Choose the month to report on. | Everyone |
| 3 | `reports-refresh` | "Refresh" button | Refresh | Recalculate the figures for the chosen period. | Everyone |
| 4 | `reports-csv` | "Download CSV" button | Download CSV | Save the figures as a spreadsheet file. | Everyone, only with the `csv` flag on |
| 5 | `reports-table` | The table | Stock value | Each row is a category and the value of its stock. | Everyone, when the period has data |

## Settings

| # | Marker | Points at | Title | Text | Who sees it |
|---|---|---|---|---|---|
| 1 | `page-title` | Heading | Settings | Shop-wide settings live here. | Manager |
| 2 | `settings-form` | The two fields | Shop details | Set the shop name and when an item counts as low on stock. | Manager |
| 3 | `settings-actions` | Save settings and Reset to defaults | Save or reset | Save settings keeps your changes. Reset to defaults puts the original values back. | Manager |

A viewer sees "not permitted" on Settings: no tour there, and "Tour this page" is disabled with a reason.
