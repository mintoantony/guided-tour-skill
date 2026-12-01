# Driver.js integration

Contents: [Install](#install) · [The engine](#the-engine) · [The Tour button](#the-tour-button) ·
[React](#react) · [Vue](#vue) · [Svelte](#svelte) · [Plain JavaScript](#plain-javascript) ·
[Angular](#angular) · [Testing notes](#testing-notes)

## Install

```bash
npm view driver.js version license      # confirm the current version and that the licence is still MIT
npm install --save-exact driver.js@<that version>
```

Pin the exact version (no `^`): the engine relies on option names and on class names such as
`driver-popover` and `driver-active-element`, and the tests assert on them. An upgrade should be a
deliberate change that reruns the sweep. Use only the main entry, not the `hints`, `checklist` or
`headless` entries.

The engine template was written against **1.14.x**. With any other version, open
`node_modules/driver.js/dist/driver.js.d.ts` and confirm these exist before relying on them: `focus`,
`closeBtnLabel`, `skipMissingElement`, `onElementMissing`, `overlayClickBehavior: 'none'`,
`disableActiveInteraction`.

## The engine

Copy `assets/tour-engine.ts` and `assets/tour-engine.css` into the app's tour folder (for example
`src/tour/`), next to `tours.ts` and `seen.ts` from `tour-data.md`. Then adapt the lines marked `ADAPT`:

- the page-title selector,
- the i18n keys of the popover controls,
- in the CSS, the `--tour-*` fallbacks → the app's own design tokens.

What the engine gives every framework:

| Behaviour | How |
|---|---|
| One importer of driver.js | Dynamic `import()` inside `startTour`; nothing else imports the library |
| No cost until used | Library and CSS load when the first tour starts |
| Never points at nothing | `liveSteps()` drops steps before start; `skipMissingElement` and `onElementMissing` skip during the tour |
| No tour on refused/failed screens | `[data-tour-off]` anywhere on the page → no steps |
| Text is safe | Titles and bodies are escaped; driver.js writes them with `innerHTML` |
| Keyboard and screen reader | Focus moves into the popover, Escape closes, each step is announced, focus returns |
| Reduced motion | `animate` and `smoothScroll` are off under `prefers-reduced-motion: reduce` |
| The tour never acts | `disableActiveInteraction: true`, overlay clicks do nothing |

The public surface is three functions: `startTour(steps, options)`, `stopTour()` and
`liveSteps(steps)`. Keep it that small. Call `stopTour()` when the route changes, so a tour never
outlives its screen.

For a JavaScript-only app, strip the type annotations; nothing else changes.

## The Tour button

One component in the top bar, present on every screen:

- A real `<button>` with a visible, translated name ("Tour"), `aria-haspopup="menu"`, `aria-expanded`,
  `aria-controls` (only while the menu it names is in the page), and the attribute `data-tour-button` (the sweep script finds it by that).
- Its menu: "Tour this page" (`data-tour-start="page"`) and, if the user wanted one, "Welcome tour"
  (`data-tour-start="welcome"`). Arrow keys move, Enter or Space chooses, Escape closes and returns focus
  to the button. Keep the menu even with one item: it is where the disabled reason shows, and the sweep
  expects button-then-item.
- "Tour this page" is `aria-disabled="true"` with a visible reason (linked by `aria-describedby`) while the
  screen is loading or `liveSteps()` is empty. Compute this when the menu opens, not on every render.
- `startTour` resolves `false` when nothing could be shown (for example the library failed to load). Do
  not ignore it: show a short translated message near the button, so the click is never silent.
- Use the app's existing menu/dropdown component if it has one. A house component beats a new one.
- Hidden in print.

Welcome tour offer (only if the user wanted it): a small `role="status"` region with one sentence, "Take
the tour", "Not now" and a close button. It does not take focus and does not dim the page. Any of its
controls calls `markWelcomeSeen()`. Never auto-start a tour on first visit: a modal overlay nobody asked
for is the most common complaint about product tours.

## React

```tsx
// src/tour/TourButton.tsx
import { useRef, useState } from 'react';
import { SCREEN_TOURS } from './tours';
import { liveSteps, startTour, stopTour } from './tour-engine';

export function TourButton({ screen }: { screen: ScreenId }) {
  const { t } = useTranslation();          // ADAPT: the app's i18n hook
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const steps = SCREEN_TOURS[screen];
  const usable = open && liveSteps(steps).length > 0;   // measured when the menu opens

  const start = () => {
    setOpen(false);
    void startTour(steps, { t, returnFocusTo: () => button.current });
  };
  // ...render the button and menu described above, using the app's own menu component
}
```

- Stop on navigation: `useEffect(() => stopTour, [screen])` in the shell (or the router's location).
- Markers are plain attributes: `<div data-tour="orders-filters">`. For a shared component, accept a
  `tourMarker?: string` prop and spread `data-tour={tourMarker}` on its root.
- `liveSteps` reads layout, so call it in an event handler or effect, never during render or on the
  server. With SSR (Next.js, Remix) the Tour button is a client component; the engine is only ever
  imported from event handlers, so it never runs on the server.
- Do not hold the driver instance in React state. The engine owns it.

## Vue

```vue
<!-- src/tour/TourButton.vue -->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';        // ADAPT
import { SCREEN_TOURS } from './tours';
import { liveSteps, startTour, stopTour } from './tour-engine';

const props = defineProps<{ screen: ScreenId }>();
const { t } = useI18n();
const route = useRoute();
const button = ref<HTMLButtonElement | null>(null);
const open = ref(false);
const usable = ref(false);

function toggle() {
  open.value = !open.value;
  if (open.value) usable.value = liveSteps(SCREEN_TOURS[props.screen]).length > 0;
}
function start() {
  open.value = false;
  void startTour(SCREEN_TOURS[props.screen], { t, returnFocusTo: () => button.value });
}
watch(() => route.fullPath, stopTour);
</script>
```

- Markers: `<section data-tour="orders-filters">`. On a component with a single root, the attribute falls
  through to the root; with multiple roots, bind it explicitly.
- `v-if` removes the element (step dropped, good). `v-show` only sets `display: none`, which gives zero
  size, so the step is dropped too.
- Nuxt: render the button inside `<ClientOnly>`.

## Svelte

```svelte
<!-- src/tour/TourButton.svelte -->
<script lang="ts">
  import { SCREEN_TOURS } from './tours';
  import { liveSteps, startTour, stopTour } from './tour-engine';
  import { t } from '../i18n';              // ADAPT: a function, not a store value; use get(t) if it is a store
  import { afterNavigate } from '$app/navigation'; // SvelteKit; otherwise call stopTour from the router hook

  export let screen: ScreenId;
  let button: HTMLButtonElement;
  let open = false;
  let usable = false;

  function toggle() {
    open = !open;
    if (open) usable = liveSteps(SCREEN_TOURS[screen]).length > 0;
  }
  function start() {
    open = false;
    void startTour(SCREEN_TOURS[screen], { t, returnFocusTo: () => button });
  }
  afterNavigate(stopTour);
</script>
```

- Markers are plain attributes. A component must forward them: `<div {...$$restProps}>` (Svelte 4) or
  spread the rest props (Svelte 5).
- The engine is only imported in the browser because it is only called from event handlers; no `browser`
  check is needed.

## Plain JavaScript

With a bundler, use the engine as it is (types stripped) and wire the button by hand:

```js
// src/tour/tour-button.js
import { SCREEN_TOURS } from './tours.js';
import { liveSteps, startTour, stopTour } from './tour-engine.js';
import { t } from '../i18n.js';             // ADAPT

const button = document.querySelector('[data-tour-button]');
const item = document.querySelector('[data-tour-start="page"]');
const screen = document.body.dataset.screen; // ADAPT: however the app names the current screen

button.addEventListener('click', () => {
  const usable = liveSteps(SCREEN_TOURS[screen] ?? []).length > 0;
  item.setAttribute('aria-disabled', String(!usable));
  // ...open the menu
});
item.addEventListener('click', () => {
  if (item.getAttribute('aria-disabled') === 'true') return;
  void startTour(SCREEN_TOURS[screen], { t, returnFocusTo: () => button });
});
window.addEventListener('popstate', stopTour);
```

Without a bundler, do not load driver.js from a public CDN at run time: that is a network request to a
third party during a tour and a supply-chain risk. Copy the pinned version's `dist/driver.js.iife.js` and
`dist/driver.css` into the app's static folder (keep the licence file beside them), load them with a
`<script>`/`<link>` that the engine injects on first use, and read the factory from
`window.driver.js.driver`. The engine stays the only file that mentions the library.

Multi-page sites: each page sets its screen id (for example `<body data-screen="orders">`), and the same
button script runs on every page.

## Angular

Not a first-class target of this skill, but the same pieces fit: the engine as a plain module, a
`TourService` that wraps `startTour`/`stopTour` and subscribes to `Router.events` to stop on navigation, a
standalone `TourButtonComponent`, markers as `[attr.data-tour]="'orders-filters'"` or plain attributes.
Text comes from the app's translation service (`translate.instant` or `$localize` messages).

## Testing notes

- **jsdom has no layout.** Every element measures 0×0, so the default visibility check drops every step.
  In unit tests pass `isVisible: () => true` (or check `el.isConnected`), or mock the engine and assert on
  what `startTour` was called with. Real geometry is the sweep's job.
- **Mock the dynamic import** of `driver.js` in engine unit tests, or let it load: it works in jsdom, but
  CSS imports may need the test runner's CSS handling switched on.
- The library marks `<body>` with `driver-active`, plus `driver-fade` when animating and `driver-simple`
  when not. The sweep uses that to prove reduced motion is honoured.
