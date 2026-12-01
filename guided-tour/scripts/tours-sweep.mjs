/**
 * Guided-tour sweep: opens every screen as every role in a real browser, runs each tour with the keyboard
 * and reports what it saw. It changes nothing: every check reads the page.
 *
 *   TOUR_APP=http://localhost:5173 node tours-sweep.mjs          (TOUR_ROLES="viewer,admin" narrows the roles)
 *
 * Fails on: a step that highlights nothing or a zero-size element, a popover outside the viewport, focus
 * outside the popover, a fetch/XHR sent while a tour runs, animation under prefers-reduced-motion, a popover
 * visible in print, focus not returned when the tour ends.
 *
 * Exit code: 0 no findings, 1 findings, 2 the sweep itself broke (including "checked no step at all").
 * Output: tours-sweep-out/report.md, results.json and one screenshot per failing step.
 *
 * Needs: `playwright` resolvable from where this file lives (npm i -D playwright; npx playwright install chromium).
 * ADAPT the CONFIG block and signIn() to the app. Nothing below them should need changing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const CONFIG = {
  app: process.env.TOUR_APP ?? 'http://localhost:5173',
  // Every role the app has, including the least privileged one. Only local, seeded or test accounts: never real credentials.
  roles: ['viewer', 'admin'],
  // Every screen that has a tour. `path` is opened with page.goto; replace openScreen() if screens have no URL.
  screens: [
    { id: 'home', path: '/' },
    // { id: 'settings', path: '/settings' },
  ],
  selectors: {
    tourButton: '[data-tour-button]', // the Tour button in the top bar
    pageTourItem: '[data-tour-start="page"]', // its "Tour this page" item
    ready: 'main', // present once a screen has finished loading
  },
  // Requests that may legitimately happen while a tour runs (for example a poll that runs all the time).
  ignoreRequests: /$^/,
  viewport: { width: 1440, height: 900 },
  narrowViewport: { width: 360, height: 740 },
};

/** ADAPT: put the browser context in the state of a signed-in user of this role, without real credentials. */
async function signIn(page, role) {
  // Examples: a dev-only role switcher, a seeded test login form, a cookie or localStorage entry the dev server accepts.
  await page.goto(`${CONFIG.app}/?role=${encodeURIComponent(role)}`);
}

async function openScreen(page, screen) {
  await page.goto(CONFIG.app + screen.path, { waitUntil: 'networkidle' });
  await page.locator(CONFIG.selectors.ready).first().waitFor({ state: 'visible', timeout: 20000 });
}

// ---------------------------------------------------------------------------------------------------------

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tours-sweep-out');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, '.gitignore'), '*\n'); // the folder ignores itself

const S = CONFIG.selectors;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const findings = [];
const results = []; // { mode, role, screen, offered, steps }
const notRun = [];

async function flag(page, at, step, what) {
  const shot = `${slug(`${at.mode}-${at.role}-${at.screen}-${step}`)}.png`;
  if (page && !fs.existsSync(path.join(OUT, shot))) await page.screenshot({ path: path.join(OUT, shot) }).catch(() => {});
  findings.push({ ...at, step, what, shot: page ? shot : '' });
  console.log(`  ! [${at.mode}] ${at.role} / ${at.screen} / step ${step}: ${what}`);
}

/** Waits until the popover and the highlighted element have stopped moving (driver.js animates and scrolls). */
async function settle(page) {
  let last = '';
  for (let i = 0, same = 0; i < 50 && same < 3; i += 1) {
    await page.waitForTimeout(80);
    const now = await page.evaluate(() => ['.driver-popover', '.driver-active-element'].map((s) => {
      const r = document.querySelector(s)?.getBoundingClientRect();
      return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}` : '-';
    }).join('|') + `|${Math.round(window.scrollY)}`);
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

const readStep = (page) => page.evaluate(() => {
  const pop = document.querySelector('.driver-popover');
  if (!pop || getComputedStyle(pop).display === 'none') return null;
  const el = document.querySelector('.driver-active-element');
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const text = (sel) => pop.querySelector(sel)?.textContent?.trim() ?? '';
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const p = box(pop);
  const e = el ? box(el) : null;
  const cs = el ? getComputedStyle(el) : null;
  return {
    progress: text('.driver-popover-progress-text'),
    title: text('.driver-popover-title'),
    body: text('.driver-popover-description'),
    target: el ? (el.dataset.tour || el.tagName.toLowerCase()) : null,
    elVisible: !!e && e[2] > e[0] && e[3] > e[1] && cs.visibility !== 'hidden' && Number(cs.opacity) > 0,
    elInView: !!e && e[2] > 0 && e[3] > 0 && e[0] < vw && e[1] < vh,
    popInside: p[0] >= 0 && p[1] >= 0 && p[2] <= vw && p[3] <= vh,
    focusInPopover: pop.contains(document.activeElement),
    hScroll: document.documentElement.scrollWidth > vw,
  };
});

// Data requests sent while a tour runs. An array only between the key that starts a tour and its end.
// Scripts and stylesheets are not counted: the tour library itself is loaded on demand.
let touring = null;
const DATA = new Set(['fetch', 'xhr', 'websocket', 'eventsource', 'ping', 'beacon']);
const listen = (page) => page.on('request', (r) => {
  if (touring && DATA.has(r.resourceType()) && !CONFIG.ignoreRequests.test(r.url())) touring.push(`${r.method()} ${new URL(r.url()).pathname}`);
});

/** Opens the Tour menu with the keyboard. Returns null when there is no Tour button, else whether "Tour this page" can be used. */
async function openMenu(page) {
  const button = page.locator(S.tourButton).first();
  if (!(await button.isVisible().catch(() => false))) return null;
  await button.focus();
  await page.keyboard.press('Enter');
  const item = page.locator(S.pageTourItem).first();
  if (!(await item.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false))) return { offered: false };
  return { offered: true, disabled: (await item.getAttribute('aria-disabled')) === 'true' || (await item.isDisabled()), item };
}

/** Steps through the running tour, keyboard only, checking each step. Ends with Escape when `escape`, else with Done. */
async function runTour(page, at, escape = false) {
  const steps = [];
  if (!(await page.locator('.driver-popover').waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false))) {
    await flag(page, at, '-', 'the tour was chosen but no popover appeared');
    return steps;
  }
  for (let i = 1; i <= 25; i += 1) {
    await settle(page);
    const s = await readStep(page);
    if (!s) break;
    if (steps.length && steps.at(-1).progress === s.progress) {
      await flag(page, at, i, 'Next did not move to another step');
      await page.keyboard.press('Escape');
      break;
    }
    const [n, total] = (s.progress.match(/\d+/g) ?? []).map(Number);
    steps.push(Object.assign(s, { n, total }));
    const bad = [
      !s.title && 'the step has no title',
      !s.body && 'the step has no body text',
      !s.target && 'the step points at nothing (no highlighted element)',
      s.target && !s.elVisible && `the highlighted element (${s.target}) is not visible or has no size`,
      s.target && s.elVisible && !s.elInView && `the highlighted element (${s.target}) was left outside the viewport`,
      !s.popInside && 'the popover is not fully inside the viewport',
      !s.focusInPopover && 'keyboard focus is not inside the popover',
      at.mode === 'narrow' && s.hScroll && 'the page scrolls horizontally',
    ].filter(Boolean);
    for (const what of bad) await flag(page, at, i, what);

    const last = n === total || !total;
    if (last && escape) {
      await page.keyboard.press('Escape');
      break;
    }
    // Keyboard only: Tab to Next (it reads "Done" on the last step), then Enter.
    let onNext = false;
    for (let k = 0; k < 8 && !onNext; k += 1) {
      onNext = await page.evaluate(() => document.activeElement?.matches('.driver-popover-next-btn') ?? false);
      if (!onNext) await page.keyboard.press('Tab');
    }
    if (!onNext) {
      await flag(page, at, i, 'Tab does not reach the Next button');
      await page.locator('.driver-popover-next-btn').focus();
    }
    await page.keyboard.press('Enter');
    if (last) break;
    await page.waitForFunction((p) => document.querySelector('.driver-popover-progress-text')?.textContent?.trim() !== p, s.progress, { timeout: 5000 }).catch(() => {});
  }
  await page.waitForFunction(() => !document.querySelector('.driver-popover, .driver-overlay'), null, { timeout: 5000 }).catch(() => {});
  const after = await page.evaluate((sel) => ({
    open: !!document.querySelector('.driver-popover, .driver-overlay'),
    focus: document.activeElement?.matches(sel) ?? false,
  }), S.tourButton);
  if (after.open) await flag(page, at, '-', escape ? 'Escape did not close the tour' : 'the tour did not close');
  if (!after.focus) await flag(page, at, '-', 'focus did not return to the Tour button when the tour ended');
  const total = steps.at(-1)?.total;
  if (total && steps.length !== total) await flag(page, at, '-', `${steps.length} steps were shown but the count says ${total}`);
  return steps;
}

/** Opens the screen's tour from the Tour button and runs it, flagging any data request sent meanwhile. */
async function pageTour(page, at, escape = false) {
  const menu = await openMenu(page);
  let r;
  if (menu === null) {
    await flag(page, at, '-', 'there is no Tour button on this screen');
    r = { ...at, offered: 'no button', steps: [] };
  } else if (!menu.offered) {
    await page.keyboard.press('Escape');
    await flag(page, at, '-', '"Tour this page" is not offered on a screen that has a tour');
    r = { ...at, offered: 'missing', steps: [] };
  } else if (menu.disabled) {
    await page.keyboard.press('Escape');
    // Disabled is right only for a refused or failed state, which the screen marks itself.
    if (!(await page.locator('[data-tour-off]').count())) await flag(page, at, '-', '"Tour this page" is disabled but the screen has no data-tour-off state');
    r = { ...at, offered: 'off', steps: [] };
  } else {
    await menu.item.focus();
    touring = [];
    await page.keyboard.press('Enter');
    const steps = await runTour(page, at, escape);
    for (const req of new Set(touring)) await flag(page, at, '-', `a request was sent during the tour: ${req}`);
    touring = null;
    r = { ...at, offered: 'yes', steps };
  }
  results.push(r);
  return r;
}

const browser = await chromium.launch();

async function fresh(role, opts = {}) {
  const ctx = await browser.newContext({ viewport: CONFIG.viewport, ...opts }); // a new context has empty storage
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  listen(page);
  await signIn(page, role);
  return { ctx, page, errors };
}

async function main() {
  const wanted = process.env.TOUR_ROLES?.split(',').map((s) => s.trim());
  const roles = CONFIG.roles.filter((r) => !wanted || wanted.includes(r));
  if (!roles.length) throw new Error('no role to sign in as');

  // Every role, every screen, desktop. Alternate Done and Escape so both ways of ending are exercised.
  for (const role of roles) {
    console.log(`\n== ${role}`);
    let s;
    try {
      s = await fresh(role);
    } catch (e) {
      notRun.push(`${role}: could not sign in (${String(e.message).slice(0, 120)})`);
      continue;
    }
    for (const [i, screen] of CONFIG.screens.entries()) {
      const at = { mode: 'desktop', role, screen: screen.id };
      try {
        await openScreen(s.page, screen);
      } catch {
        // A screen a role may not open is not a finding: the tour must simply not be reachable there.
        results.push({ ...at, offered: 'not reachable', steps: [] });
        console.log(`  ${screen.id}: not reachable for this role`);
        continue;
      }
      const r = await pageTour(s.page, at, i % 2 === 1);
      console.log(`  ${screen.id}: ${r.offered === 'yes' ? `${r.steps.length} steps` : r.offered}`);
    }
    for (const e of s.errors) await flag(null, { mode: 'desktop', role, screen: '-' }, '-', `page error: ${e}`);
    await s.ctx.close();
  }

  // The first screen whose tour ran, for the single-screen checks below.
  const ran = results.find((r) => r.offered === 'yes' && r.steps.length);
  if (!ran) return;
  const screen = CONFIG.screens.find((x) => x.id === ran.screen);

  // Phone width: nothing may overflow and every step must still fit.
  {
    console.log(`\n== narrow (${ran.role} / ${screen.id})`);
    const { page, ctx } = await fresh(ran.role, { viewport: CONFIG.narrowViewport });
    await openScreen(page, screen);
    await pageTour(page, { mode: 'narrow', role: ran.role, screen: screen.id });
    await ctx.close();
  }

  // Reduced motion: driver.js marks the body driver-fade when it animates, driver-simple when it does not.
  {
    console.log(`\n== reduced motion (${ran.role} / ${screen.id})`);
    const { page, ctx } = await fresh(ran.role, { reducedMotion: 'reduce' });
    const at = { mode: 'reduced-motion', role: ran.role, screen: screen.id };
    await openScreen(page, screen);
    const menu = await openMenu(page);
    if (menu?.offered && !menu.disabled) {
      await menu.item.focus();
      await page.keyboard.press('Enter');
    }
    if (!(await page.locator('.driver-popover').waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false))) await flag(page, at, '-', 'no tour started, so reduced motion was not checked');
    else {
      const body = await page.evaluate(() => document.body.className);
      if (/\bdriver-fade\b/.test(body) || !/\bdriver-simple\b/.test(body)) await flag(page, at, '-', `the tour animates although the system asks for reduced motion (body class "${body}")`);

      // Print, while the tour is open: neither the popover nor the overlay may reach paper.
      const atPrint = { ...at, mode: 'print' };
      await page.emulateMedia({ media: 'print' });
      for (const sel of ['.driver-popover', '.driver-overlay']) if (await page.locator(sel).first().isVisible()) await flag(page, atPrint, '-', `${sel} is visible in print`);
      await page.emulateMedia({ media: null });
      results.push({ ...atPrint, offered: 'print', steps: [] });
    }
    await page.keyboard.press('Escape');
    results.push({ ...at, offered: 'yes', steps: [] });
    await ctx.close();
  }
}

function report() {
  const desk = results.filter((r) => r.mode === 'desktop');
  const roles = [...new Set(desk.map((r) => r.role))];
  const failed = (r) => findings.some((f) => f.mode === r.mode && f.role === r.role && f.screen === r.screen);
  const cell = (role, id) => {
    const r = desk.find((x) => x.role === role && x.screen === id);
    if (!r) return '–';
    return `${r.offered === 'yes' ? `${r.steps.length} steps` : r.offered} ${failed(r) ? '**FAIL**' : 'ok'}`;
  };
  const tours = results.filter((r) => r.steps.length);
  const counts = { roles: roles.length, screens: CONFIG.screens.length, toursRun: tours.length, stepsChecked: tours.reduce((n, r) => n + r.steps.length, 0), findings: findings.length };
  // A marker no role was ever shown: its step exists in the data, but the sweep never saw where it points.
  const seen = {};
  for (const r of desk) for (const st of r.steps) (seen[r.screen] ??= new Set()).add(st.target);
  const md = [
    `Counts: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
    '',
    '## Role × screen (desktop)',
    '',
    `| Screen | ${roles.join(' | ')} |`,
    `|---|${roles.map(() => '---').join('|')}|`,
    ...CONFIG.screens.map((s) => `| ${s.id} | ${roles.map((r) => cell(r, s.id)).join(' | ')} |`),
    '',
    '## Other runs',
    '',
    ...results.filter((r) => r.mode !== 'desktop').map((r) => `- ${r.mode}: ${r.role} / ${r.screen} — ${failed(r) ? '**FAIL**' : 'ok'}`),
    '',
    '## Findings',
    '',
    findings.length ? '| # | Run | Role | Screen | Step | What is wrong | Screenshot |\n|---|---|---|---|---|---|---|' : 'None.',
    ...findings.map((f, i) => `| ${i + 1} | ${f.mode} | ${f.role} | ${f.screen} | ${f.step} | ${f.what.replace(/\|/g, '\\|')} | ${f.shot} |`),
    '',
    '## Targets shown, per screen (compare with the tour data: a declared step missing here was shown to no role)',
    '',
    ...Object.entries(seen).map(([id, set]) => `- ${id}: ${[...set].join(', ')}`),
    '',
    '## Not run',
    '',
    ...(notRun.length ? notRun.map((n) => `- ${n}`) : ['- nothing was skipped']),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'report.md'), md);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ counts, findings, notRun, results }, null, 1));
  console.log(`\n${md}`);
  return counts;
}

try {
  await main();
  process.exitCode = findings.length ? 1 : 0;
} catch (e) {
  console.error(e);
  process.exitCode = 2;
} finally {
  // A sweep that saw nothing must not pass: it usually means signIn() or the selectors are wrong.
  if (!report().stepsChecked) {
    console.error('The sweep checked no step at all.');
    process.exitCode = 2;
  }
  await browser.close();
}
