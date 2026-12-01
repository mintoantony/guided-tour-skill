# Guard-test templates

Three kinds of test keep tours honest after the person who built them has moved on:

1. **Guards** read the tour table and the source files and prove they agree. No rendering. Fast.
2. **Per-screen tests** render each screen in each role and state and check which steps are present.
3. **The sweep** does the same in a real browser (see `sweep.md`).

The templates use Vitest syntax. Jest needs only the import line changed. With another runner (Mocha,
node:test, Playwright component tests) keep the assertions and change the wrapper. If the app has no test
runner at all, say so at the confirmation step and propose adding the lightest one that fits the stack; the
guards are plain Node file reads and can run under `node --test`.

Everything marked `ADAPT` depends on the app.

## 1. Guards

```ts
// src/tour/__tests__/tour-guards.test.ts
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCREEN_TOURS, WELCOME_TOUR, type TourStep } from '../tours';
import en from '../../i18n/en.json'; // ADAPT: the base language
import fr from '../../i18n/fr.json'; // ADAPT: every other language the app ships
import de from '../../i18n/de.json';

const SRC = join(__dirname, '..', '..'); // ADAPT: the source root
const ENGINE = 'tour/tour-engine.ts'; // ADAPT
const MARKUP = /\.(tsx|jsx|vue|svelte|html)$/; // ADAPT: files that can carry data-tour
const MAX_STEPS = 8; // ADAPT if the user agreed another limit
const MAX_SENTENCES = 2;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const isTest = (p: string) => /(__tests__|\.test\.|\.spec\.)/.test(p);
const sources = walk(SRC).filter((p) => !isTest(p) && !p.includes(`${sep}node_modules${sep}`));
const rel = (p: string) => p.slice(SRC.length + 1).split(sep).join('/');

const allTours: Array<[string, TourStep[]]> = [['welcome', WELCOME_TOUR], ...Object.entries(SCREEN_TOURS)];
const leaf = (table: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((n, k) => (n as Record<string, unknown> | undefined)?.[k], table); // ADAPT for flat key files

describe('tour guards', () => {
  it('driver.js is imported by the engine alone', () => {
    const importers = sources
      .filter((p) => /\.(ts|tsx|js|jsx|vue|svelte|css|scss)$/.test(p))
      .filter((p) => /['"]driver\.js(\/[^'"]*)?['"]/.test(readFileSync(p, 'utf8')))
      .map(rel);
    expect(importers).toEqual([ENGINE]);
  });

  it('markers agree both ways: every step has exactly one marker in the source, every marker has a step', () => {
    const named = new Set(allTours.flatMap(([, steps]) => steps.map((s) => s.marker)).filter((m) => m !== 'page-title'));
    const placed = new Map<string, string[]>();
    for (const p of sources.filter((f) => MARKUP.test(f))) {
      // Literal values only. A marker built at run time cannot be checked, so the last assertion below forbids them.
      for (const m of readFileSync(p, 'utf8').matchAll(/data-tour=(?:"([^"{}]+)"|'([^'{}]+)'|\{\s*['"]([^'"]+)['"]\s*\})/g)) {
        const marker = m[1] ?? m[2] ?? m[3];
        placed.set(marker, [...(placed.get(marker) ?? []), rel(p)]);
      }
    }
    for (const marker of named) expect(placed.get(marker) ?? [], `step marker "${marker}" must be in the source exactly once`).toHaveLength(1);
    for (const marker of placed.keys()) expect(named.has(marker), `data-tour="${marker}" is in the source but no tour names it`).toBe(true);
    for (const marker of named) expect(marker, 'markers are lower case and hyphenated').toMatch(/^[a-z0-9]+(-[a-z0-9]+)+$/);
  });

  it('every step target is a data-tour marker, never a CSS selector', () => {
    for (const [name, steps] of allTours) for (const s of steps) expect(s.marker, `${name}`).not.toMatch(/[.#\[\s>]/);
  });

  it('every text key exists in every language, and is not left in the base language', () => {
    const keys = [...allTours.flatMap(([, steps]) => steps.flatMap((s) => [s.titleKey, s.bodyKey])), ...Object.keys((en as any).tour.chrome).map((k) => `tour.chrome.${k}`)];
    expect(keys.length).toBeGreaterThan(0);
    for (const key of new Set(keys)) {
      const base = leaf(en, key);
      expect(typeof base === 'string' && base !== '', `en ${key} missing`).toBe(true);
      for (const [lang, table] of [['fr', fr], ['de', de]] as const) { // ADAPT
        const text = leaf(table, key);
        expect(typeof text === 'string' && text !== '', `${lang} ${key} missing`).toBe(true);
        // Same text as the base usually means "copied, not translated". Allow short labels that really are the same.
        if (String(base).length > 12) expect(text, `${lang} ${key} is still the base-language text`).not.toBe(base);
      }
    }
  });

  it('no orphan tour text: every key under tour.* (except chrome and the button) is used by a step', () => {
    const used = new Set(allTours.flatMap(([, steps]) => steps.flatMap((s) => [s.titleKey, s.bodyKey])));
    const leaves = (node: unknown, path: string[]): string[] =>
      typeof node === 'string' ? [path.join('.')] : Object.entries(node as object).flatMap(([k, v]) => leaves(v, [...path, k]));
    for (const key of leaves((en as any).tour, ['tour']).filter((k) => !k.startsWith('tour.chrome.'))) expect(used.has(key), `${key} is not used by any step`).toBe(true);
  });

  it('limits: steps per tour, sentences per step, a screen tour starts at the page title', () => {
    for (const [name, steps] of allTours) {
      expect(steps.length, name).toBeLessThanOrEqual(MAX_STEPS);
      if (name !== 'welcome' && steps.length > 0) expect(steps[0].marker, name).toBe('page-title');
      for (const s of steps) {
        const body = String(leaf(en, s.bodyKey));
        const sentences = body.split(/[.!?]+(?:\s|$)/).filter((x) => x.trim() !== '');
        expect(sentences.length, `${name}/${s.marker}: "${body}"`).toBeLessThanOrEqual(MAX_SENTENCES);
      }
    }
  });

  it('tour text is plain and fixed: no placeholder, no markup', () => {
    for (const [name, steps] of allTours) for (const s of steps) for (const key of [s.titleKey, s.bodyKey]) {
      expect(String(leaf(en, key)), `${name}/${s.marker}`).not.toMatch(/[{}<>$]/);
    }
  });
});
```

Notes:

- **Sentence counting** runs on the base language only. Abbreviations with full stops ("e.g.") count as
  sentence ends; reword the step rather than weakening the test.
- **JavaScript-only apps** add one more guard, because there is no typecheck to do it: the keys of
  `SCREEN_TOURS` equal the app's list of screens (read from the router table).
- If the i18n files are not JSON (TypeScript objects, YAML, `.po`), load them with whatever the app's own
  tests use and keep the assertions.
- If the user chose to keep text hard-coded (single-language app), the translation guard shrinks to "every
  key exists" and the rest stays.

## 2. Per-screen presence and absence

One test file per group of screens. For each screen: render it with fixtures for each role and each state,
then compare the steps that survive with the list you expect. The expectation is written out by hand on
purpose: it is the reviewed statement of who sees what.

```tsx
// src/tour/__tests__/tour-screens.test.tsx  (React Testing Library shown; see below for other stacks)
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SCREEN_TOURS } from '../tours';
import { liveSteps } from '../tour-engine';
import { OrdersScreen } from '../../screens/OrdersScreen'; // ADAPT
import { renderWithApp } from '../../test/render'; // ADAPT: the app's own helper for providers, router, mocked API

afterEach(cleanup);

// jsdom has no layout, so "on screen" means "in the document" here. Real size is checked by the sweep.
const shown = (screen: keyof typeof SCREEN_TOURS) =>
  liveSteps(SCREEN_TOURS[screen], (el) => el.isConnected).map((s) => s.marker);

describe('orders tour', () => {
  it('an admin with data sees every step', async () => {
    renderWithApp(<OrdersScreen />, { role: 'admin', orders: [/* fixture rows */] });
    await waitFor(() => expect(shown('orders')).toEqual(['page-title', 'orders-new', 'orders-filters', 'orders-table', 'orders-row-actions']));
  });

  it('a viewer sees no step about creating or changing orders', async () => {
    renderWithApp(<OrdersScreen />, { role: 'viewer', orders: [/* fixture rows */] });
    await waitFor(() => expect(shown('orders')).toEqual(['page-title', 'orders-filters', 'orders-table']));
  });

  it('with no orders, the table and row steps go and the create step stays', async () => {
    renderWithApp(<OrdersScreen />, { role: 'admin', orders: [] });
    await waitFor(() => expect(shown('orders')).toEqual(['page-title', 'orders-new']));
  });

  it('when loading fails, the screen is marked data-tour-off and no step is shown', async () => {
    renderWithApp(<OrdersScreen />, { role: 'admin', ordersError: 500 });
    await waitFor(() => expect(document.querySelector('[data-tour-off]')).not.toBeNull());
    expect(shown('orders')).toEqual([]);
  });

  it('with the export flag off, the export step is absent', async () => { /* same shape, flag fixture */ });
});
```

Rules for these tests:

- Cover, per screen: each role that can open it; the empty state; the failed or refused state; each
  feature flag that changes what is rendered. Use the matrix from exploration.
- Use fictional fixture data. Never copy real records into tests.
- Other stacks: `@testing-library/vue` or `@testing-library/svelte` have the same `render`; for plain
  JavaScript, set `document.body.innerHTML` from the page template and run the page's init function.
- If the app has no component-test setup and adding one is out of proportion, say so and rely on the sweep
  for presence and absence, with roles and states driven through the real app.

## 3. Coverage: every action button outside dialogs has a step

Add this assertion to each per-screen test (admin, full data), so a button added later without a step
fails the build:

```ts
const inDialog = (el: Element) => el.closest('[role="dialog"], dialog, [aria-modal="true"]') !== null;
const inNav = (el: Element) => el.closest('nav, header, [role="navigation"], [role="banner"]') !== null;
const label = (el: Element) => (el.textContent?.trim() || el.getAttribute('aria-label') || '').toLowerCase();
// The words of the step that owns a marker, in the base language. ADAPT 'orders' and t().
const stepText = (marker: string | null | undefined) => {
  const s = SCREEN_TOURS.orders.find((x) => x.marker === marker);
  return s ? `${t(s.titleKey)} ${t(s.bodyKey)}`.toLowerCase() : '';
};
// Covered = inside a marked element AND named by that step's text. Being inside a big marked container
// (the table) is not enough: without the name check this assertion could never fail for row buttons.
const covered = (el: Element) => label(el) !== '' && stepText(el.closest('[data-tour]')?.getAttribute('data-tour')).includes(label(el));

const loose = [...document.querySelectorAll('main button, main [role="button"], main a[class*="button"]')] // ADAPT the last selector to how the app styles link-buttons
  .filter((el) => !inDialog(el) && !inNav(el) && !covered(el))
  .map(label);
expect(loose, 'action buttons with no tour step that names them').toEqual([]);
```

A button counts as covered when it sits inside a marked element whose step text names it, which is how
grouped buttons share one step. Icon-only buttons are matched by their `aria-label`. If a button is deliberately left out (a cosmetic toggle, a "back to top"), list it in an explicit
allow-list in the test with a comment saying why. An allow-list is a decision; a silent gap is a bug.

## 4. The engine and the button (small unit tests)

Worth having, each a few lines:

- `startTour` resolves `false` and loads nothing when no step is on screen, or when `[data-tour-off]` is present.
- `liveSteps` with its real visibility check drops a target that has zero size (mock `getBoundingClientRect`
  to 0×0 for one marker only) and one with `visibility: hidden`. Tests that replace the check everywhere
  never exercise it.
- A second `startTour` while the first is still loading wins; the first resolves `false`.
- Under `matchMedia('(prefers-reduced-motion: reduce)')` the driver is configured with `animate: false`.
- Text with `<` in it reaches the popover escaped.
- `welcomeSeen()` returns `false` and `markWelcomeSeen()` does not throw when `localStorage` throws.
- The Tour button: Escape closes the menu and focus returns to the button; "Tour this page" is
  `aria-disabled` with a described reason when no step is on screen.
- Starting a tour calls `fetch` zero times (stub `fetch`, start, compare call counts).
