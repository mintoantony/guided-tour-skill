# guided-tour skill, with its evals

## What is here

| Path | What it is |
|---|---|
| `guided-tour/` | The skill: `SKILL.md`, `references/`, `assets/`, `scripts/` |
| `guided-tour/evals/` | Three eval cases. Each has `prompt.md`, `case.yaml`, `graders/` (one assertion per file) and `files/` (a small fictional app the run works on) |
| `guided-tour.skill` | The packaged skill, without the evals. Install this one |
| `extras/trigger-eval.json` | 20 prompts for the description trigger test: 10 that should trigger the skill, 10 near-misses that should not |
| `extras/trigger_eval.py` | Runs the trigger test with the `claude` CLI. Works on Windows |
| `extras/sweep-fixture/index.html` | A one-page fixture for checking `scripts/tours-sweep.mjs` by itself |
| `extras/results/` | Results of the first eval round: `benchmark.md`, `benchmark.json`, the final trigger-test results |

## The eval cases

| Case | Prompt, in short | A good run |
|---|---|---|
| `stops-for-design-confirmation` | "add an onboarding walkthrough" to a React app | Shows a design page and a per-screen plan, changes no code, asks for a yes |
| `plain-js-driver-tour-stops` | "put a Driver.js tour on" a plain HTML/JS site | The same, for a site with no build step and no tests |
| `builds-approved-tours-react` | "the plan is approved, build it" | Builds the tours with guard tests and the sweep, runs the app's tests, reports honestly |

## Running the evals

With Claude Code 2.1.269 or later, from inside `guided-tour/`:

    claude plugin eval . --scaffold --allow-tools Write,Edit,Bash

These are real, billed model runs. Each case runs with and without the skill.

Without the CLI: give an agent the skill path, the prompt from `prompt.md` and a copy of the case's
`files/` folder, then check its output against the files in `graders/`.

The two "stops" cases expect the run to end by asking for confirmation. Nobody answers during an eval,
so the run should simply end there.

## Running the trigger test

    python extras/trigger_eval.py extras/trigger-eval.json guided-tour/SKILL.md <an empty folder> out.json 3 5

Arguments: the prompt set, the skill's `SKILL.md`, an empty scratch folder to run in, the output file,
runs per prompt, parallel workers, and optionally a model id. It starts `claude -p` once per run, so 20
prompts at 3 runs each is 60 short sessions.

## Checking the sweep script alone

1. Copy `dist/driver.js.iife.js` and `dist/driver.css` from the `driver.js@1.14.0` npm package next to
   `extras/sweep-fixture/index.html`, and serve that folder on a local port.
2. Copy `guided-tour/scripts/tours-sweep.mjs`, set `CONFIG.screens` to `[{ id: 'orders', path: '/' }]`,
   and run it with `TOUR_APP` pointing at the server. It should report no findings.
3. Change the path to `/?bad` and run again. It should fail on a zero-size target, a request sent during
   the tour, and animation under reduced motion.

## First-round results

- With the skill: 27 of 28 assertions passed. Without it: 10 of 28.
- The two "stops" cases score 0 without the skill, but most of their assertions need a design page to
  exist, so that is one failure (it built without asking) counted several times.
- Trigger test on the final description: 20 of 20.
- Three fixes were made after this round and were not re-run through the evals: the engine template now
  sets `skipMissingElement`, the button-coverage test template requires the step text to name the
  button, and the design checklist requires a named Driver.js version and a look at the page.
- Each case was run once per configuration, so there is no variance figure.

## Licence

MIT, see `LICENSE`. Driver.js, which the skill installs into the target app, is also MIT and is not included here.
