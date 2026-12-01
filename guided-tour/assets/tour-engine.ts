/**
 * Tour engine: the ONLY module that imports driver.js (a guard test enforces this).
 * driver.js and its CSS load on demand, so tours cost nothing until one starts.
 *
 * Written against driver.js 1.14.x. If you pin another version, check every option below
 * against node_modules/driver.js/dist/driver.js.d.ts before trusting it.
 *
 * Lines marked ADAPT are the only places that know anything about the host app.
 */
import type { Driver } from 'driver.js';
import type { TourStep } from './tours';

export interface TourOptions {
  /** The app's own translate function; text is looked up when the tour starts, so the current language wins. */
  t: (key: string) => string;
  /** Where focus goes when the tour ends: normally the Tour button. */
  returnFocusTo: () => HTMLElement | null;
  /** Override where layout does not exist (jsdom gives every element zero size). */
  isVisible?: (el: Element) => boolean;
  onEnd?: () => void;
}

// ADAPT: the screen's own heading. The reserved marker 'page-title' resolves to it, so headings need no attribute.
const PAGE_TITLE_SELECTOR = 'main h1';
// ADAPT: the i18n keys of the popover's own controls. progress must contain {{current}} and {{total}}.
const CHROME = { next: 'tour.chrome.next', back: 'tour.chrome.back', done: 'tour.chrome.done', close: 'tour.chrome.close', progress: 'tour.chrome.progress' };

let active: Driver | null = null;
// Every start and stop takes a new number, so a start still loading when another began gives way.
let run = 0;

export const resolveMarker = (marker: string): Element | null =>
  marker === 'page-title' ? document.querySelector(PAGE_TITLE_SELECTOR) : document.querySelector(`[data-tour="${marker}"]`);

const hasSize = (el: Element): boolean => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};

/**
 * The steps whose target is on screen right now. This one rule is how role, permission, empty state and
 * feature flags are handled: what the app did not render, the tour does not mention.
 * A screen showing a refused or failed state carries data-tour-off and gets no tour at all.
 */
export function liveSteps(steps: TourStep[], isVisible: (el: Element) => boolean = hasSize): TourStep[] {
  if (document.querySelector('[data-tour-off]')) return [];
  return steps.filter((s) => {
    const el = resolveMarker(s.marker);
    return el !== null && isVisible(el);
  });
}

// driver.js writes title and description with innerHTML; tour text is plain text.
const escapeText = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function stopTour(): void {
  run += 1;
  active?.destroy();
  active = null;
}

/** Resolves false (and shows nothing) when no step is on screen, the library fails to load, or another start or a stop came first. */
export async function startTour(steps: TourStep[], options: TourOptions): Promise<boolean> {
  stopTour();
  const kept = liveSteps(steps, options.isVisible);
  if (kept.length === 0) return false;

  const mine = run;
  let driver: typeof import('driver.js').driver;
  try {
    // Our stylesheet loads after the library's, so its overrides win however the two loads race.
    [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css').then(() => import('./tour-engine.css'))]);
  } catch {
    return false;
  }
  if (mine !== run) return false;

  const { t } = options;
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  active = driver({
    animate: !reduced,
    smoothScroll: !reduced,
    allowClose: true, // Escape and the close button
    overlayClickBehavior: 'none', // a stray click must not lose the reader's place
    overlayColor: 'var(--tour-overlay, #000)',
    overlayOpacity: 0.6,
    disableActiveInteraction: true, // a tour explains; it never operates the app
    focus: 'popover',
    popoverClass: 'app-tour',
    showProgress: true,
    progressText: t(CHROME.progress),
    nextBtnText: t(CHROME.next),
    prevBtnText: t(CHROME.back),
    doneBtnText: t(CHROME.done),
    closeBtnLabel: t(CHROME.close),
    // With focus inside the dialog the library leaves its live region silent; announce the step there ourselves.
    onPopoverRender: (pop) => {
      pop.wrapper.setAttribute('aria-modal', 'true');
      const live = document.querySelector('.driver-live-region');
      if (live) live.textContent = `${pop.title.textContent ?? ''}. ${pop.description.textContent ?? ''} ${pop.progress.textContent ?? ''}`;
    },
    // A target can disappear while the tour runs (data reloaded, panel collapsed). Both settings are needed,
    // checked against 1.14.0: skipMissingElement steps over a target that is gone when the tour reaches it
    // (forwards and backwards); the hook moves on when the target is removed while it is being shown.
    skipMissingElement: true,
    onElementMissing: (_el, _step, { driver: d }) => {
      if (d.hasNextStep()) d.moveNext();
      else d.destroy();
    },
    steps: kept.map((s, i) => ({
      element: () => resolveMarker(s.marker) as Element,
      popover: {
        showButtons: i === 0 ? ['next', 'close'] : ['next', 'previous', 'close'],
        title: escapeText(t(s.titleKey)),
        description: escapeText(t(s.bodyKey)),
      },
    })),
    onDestroyed: () => {
      active = null;
      options.returnFocusTo()?.focus();
      options.onEnd?.();
    },
  });
  active.drive();
  return true;
}
