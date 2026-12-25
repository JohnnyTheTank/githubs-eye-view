# End-to-end tests

A small suite of smoke tests that drives the site in a real browser (Playwright, Chromium). It answers one question:
does the page still work when its parts run together? Why it looks like this is in
[ADR 0049](../adr/0049-end-to-end-smoke-tests.md).

## Run them

```bash
npx playwright install chromium   # once
npm run e2e                       # builds the fixture site, serves it, runs the tests: under a minute
npm run e2e -- e2e/phone.spec.ts  # one file
npm run e2e -- --headed -g popup  # watch the tests whose name has "popup"
npx playwright show-trace test-results/<test>/trace.zip   # after a failure
```

`npm run e2e` does not touch `data/` or `dist/`. It builds into `dist-e2e/` from `e2e/fixture/data/` and serves that on
port 4179 (`E2E_PORT` to change it). Nothing needs `npm run collect` or a network connection.

## What is where

| File                   | What                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `playwright.config.ts` | Browser flags (WebGL on SwiftShader), English locale, traces and screenshots on failure                    |
| `e2e/serve.ts`         | Builds the site with the fixture and starts `vite preview`                                                 |
| `e2e/fixture/data/`    | The [Manifest](../GLOSSARY.md#manifest) and three layers of made-up points                                 |
| `e2e/fixtures.ts`      | Every test's page: outside requests stubbed, errors collected; helpers that read the map                   |
| `e2e/*.spec.ts`        | The tests: `globe`, `tour`, `share`, `toolbar` (language, colour scheme, place search), `unusual`, `phone` |

## Writing a test

- Import `test` and `expect` from `./fixtures`, not from `@playwright/test`. The page then has no network but the
  preview server, collects console errors in `watch.errors` and outside requests in `watch.outside`.
- Open the site with `openSite(page, "/#view=3/50/10&layers=fixture-quakes")`. A hash with `layers=` is a link to a
  view, so the [Guided tour](../GLOSSARY.md#guided-tour) does not start by itself; a bare `/` is a first visit.
- Ask the map, not the pixels: `dotsOf(page, layer)` counts the features a layer draws, `paintOf` reads a basemap
  colour, `cameraOf` the camera, `pagePoint` turns a longitude and latitude into the position to click. The build
  exposes `window.map` for this only when `VITE_E2E` is set (`e2e/serve.ts` does).
- Wait for the state, not for time: `expect(...).toHaveText`, `expect.poll(...)`. A fixed sleep is a flaky test.
- Layers in the panel are ticked through their row (`toggle(page, id)`): the checkbox itself is drawn as a dot.
- Another outside host means a new stub in `e2e/fixtures.ts` and a sentence in the ADR.

## The fixture

Three layers, each the only one of its [theme](../GLOSSARY.md#theme): `fixture-quakes` (six points off the US west
coast, "Fixture quake Alpha" has a details link), `fixture-ferries` and `fixture-storks` (four points each in Germany).
None of the ids is in `FEATURED` or in a group, so a first visit starts with an empty map. A new test that needs more
data adds to these files; keep them small, because the build copies them into the site.

## In CI

The `e2e` job in [ci.yml](../../.github/workflows/ci.yml) installs only Chromium's headless shell and runs the same
command. When a test fails it uploads `test-results/` (a trace and a screenshot per failure) and `playwright-report/`
as the artifact `e2e-results`, kept for seven days. Download it and open the trace with `npx playwright show-trace`.
