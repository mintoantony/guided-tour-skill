# Accessibility checklist (WCAG 2.2 AA)

A tour is a modal layer over someone's work. If it traps, hides or surprises, it is worse than no tour.
Go through this list before reporting the work as done. "Engine" means `assets/tour-engine.ts` already does
it, so the job is only to not undo it. "Verify" means look, in the browser.

## Keyboard

- [ ] The Tour button is a real `<button>`, reachable by Tab, operated with Enter and Space. (2.1.1)
- [ ] Its menu: arrow keys move between items, Enter/Space chooses, Escape closes and returns focus to the button.
- [ ] When a tour starts, focus moves into the popover. Engine: `focus: 'popover'`. (2.4.3)
- [ ] Tab and Shift+Tab stay inside the popover while it is open. Verify. (2.1.2: and Escape always gets out)
- [ ] Escape closes the tour at any step. Engine: `allowClose: true`.
- [ ] Right/Left arrows move Next/Back (library default). Check they do not clash with an app shortcut.
- [ ] When the tour ends by Done, Close or Escape, focus returns to the Tour button. Engine: `returnFocusTo`.
- [ ] Nothing behind the popover can be operated while a tour runs, by mouse or keyboard. Engine.

## Screen readers

- [ ] The popover is a dialog named by the step title. The library sets `role="dialog"` and labels; the engine adds `aria-modal`.
- [ ] Each step is announced politely: title, body, position ("2 of 5"). Engine: writes to the live region on each render. (4.1.3)
- [ ] The close button has a translated accessible name. Engine: `closeBtnLabel`.
- [ ] Next/Back/Done are translated real buttons, in every language the app has.
- [ ] The Tour button exposes `aria-haspopup`, `aria-expanded`, `aria-controls`.
- [ ] A disabled "Tour this page" uses `aria-disabled="true"` plus a visible reason linked with `aria-describedby`, and stays focusable so the reason can be reached.
- [ ] The welcome offer, if any, is `role="status"`: announced, never focused, never modal.
- [ ] `data-tour` markers add no role, name or tab stop to the elements they mark.
- [ ] Try one full tour with one screen reader (NVDA, VoiceOver or TalkBack) and note the result in the report.

## Seeing

- [ ] Popover text and buttons meet contrast 4.5:1 for text, 3:1 for the button boundary and focus ring, in every theme the app has (light, dark, high contrast). (1.4.3, 1.4.11)
- [ ] The highlighted element has a visible ring, so the highlight does not rely on the dim overlay alone. CSS template. (1.4.1)
- [ ] Focus is visible on every popover button. The CSS template restores a focus ring the library's reset removes. (2.4.7)
- [ ] The focused popover is never hidden behind a sticky header or footer. (2.4.11 Focus Not Obscured)
- [ ] Buttons are at least 24×24 CSS px; the template uses 40. (2.5.8 Target Size)
- [ ] At 320px width and at 200% zoom the popover fits and nothing scrolls sideways. CSS template: `max-width: min(340px, 100vw - 32px)`. (1.4.10, 1.4.4)
- [ ] With text spacing overrides the popover grows instead of clipping. No fixed heights. (1.4.12)

## Motion and timing

- [ ] Under `prefers-reduced-motion: reduce` there is no fade, no smooth scroll. Engine: `animate` and `smoothScroll` off. Sweep checks it. (2.3.3 is AAA, but honouring the setting is expected)
- [ ] No step advances on a timer. The reader sets the pace. (2.2.1)
- [ ] No tour starts on its own. The welcome tour is offered, not launched. (3.2.1)

## Content

- [ ] The popover's language is the page's language; text comes from the i18n files. (3.1.1, 3.1.2)
- [ ] Step text does not rely on position, colour or shape alone ("the green button on the right"); it names the control. (1.3.3)
- [ ] At most 2 sentences per step, plain words, the same names the screen uses.
- [ ] The Tour button is in the same place on every screen. (3.2.3, 3.2.6 Consistent Help)

## Print

- [ ] Popover, overlay, Tour button and welcome offer are hidden under `@media print`. CSS template covers the popover and overlay; add the button and the offer in their own styles.

## What automated checks cover

- The sweep: focus in the popover, Tab reaches Next, Escape closes, focus returns, reduced motion, print, 360px fit.
- Unit tests: menu keyboard behaviour, `aria-disabled` with a reason.
- By hand, once: contrast in each theme, 200% zoom, one screen-reader pass.
