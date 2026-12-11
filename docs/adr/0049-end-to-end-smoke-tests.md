# 0049: End-to-end smoke tests in a real browser

- Status: Accepted
- Date: 2026-12-11

## Context

Vitest covers the pure parts: parsers, selection and share links, the colour scheme's order of precedence, the tour's
steps. What it cannot see is whether the pieces work together in a browser: that the page boots without errors, that a
layer switched on draws its dots, that a click opens a popup, that a share link comes back as the same view. Several
recent changes broke exactly that kind of thing (the Layers button on phones, the chip row, the language list) and were
found by looking at the page by hand.

Pull requests have no collected data: `data/` holds only the manifest, and the layer files live on the published site
([ADR 0014](0014-layer-data-on-the-site.md)). A browser test therefore needs data of its own, and must not depend on
OpenFreeMap or Photon being reachable.

## Decision

- **Playwright, Chromium only**, as a dev dependency (`@playwright/test`). It brings the runner, auto-waiting
  assertions, traces and the phone emulation. `scripts/screenshots.ts` stays as it is: it drives Chrome over the
  DevTools protocol for pictures and has no assertions to share.
- **The production build, served by `vite preview`**, not the dev server: it is what visitors get, with minified
  code, split language chunks and the compact map files. `e2e/serve.ts` builds and serves it; Playwright starts it.
- **A fixture dataset in git** (`e2e/fixture/data/`): a manifest and three layers of four to six made-up points. The
  build reads it through `EYE_DATA_DIR`, `EYE_HISTORY_DIR` and `EYE_OUT_DIR` ([vite.config.ts](../../vite.config.ts)),
  and writes `dist-e2e/`, so `data/` and `dist/` are never touched and the real data never changes a test.
- **The map's state, not pixels.** The test build, and only it (`VITE_E2E=1`), exposes the map as `window.map`, as the
  dev server does. Tests ask whether a layer is in the style, how many features a layer draws
  (`queryRenderedFeatures`) and which paint colour the basemap has.
- **No network except the preview server.** Every other request is answered by the test: OpenFreeMap's style by a
  minimal one, Photon by `test/fixtures/photon-koeln.json`, anything else with an empty answer that fails the first
  test, so a new outside request is noticed. WebGL runs on SwiftShader, so no GPU is needed.
- **Smoke, not coverage.** Fifteen tests of the user-visible paths: boot without console errors, the tour on a first
  visit and its skip, a layer's dots, a popup, the share link round trip, language and colour scheme, place search,
  and the phone layout (Layers button, one chip row, toolbar). The whole run takes under a minute.
- **A separate CI job** `e2e` in `ci.yml`, next to `check`: it installs only Chromium's headless shell, and uploads
  traces, screenshots and the HTML report as an artifact when a test fails. One retry in CI. `npm test` does not run
  the specs: Vitest's `include` names `test/` only and excludes `e2e/`.
- **Biome's Playwright rules for `e2e/` only.** Biome enables them for the whole project as soon as `@playwright/test`
  is installed, and they flag the async `describe` callbacks of the Vitest tests. `biome.json` switches the domain off
  and back on for `e2e/**`.

## Consequences

- A change to something the tests look at (a selector, a label, the phone breakpoint) may need the test changed in the
  same pull request. The how-to ([End-to-end tests](../topics/end-to-end-tests.md)) says where.
- `ci.yml` is also called by `deploy.yml`, so the job gates a deploy as well, and adds about a minute and a half to it.
  A flaky test would hold up a deploy: it gets fixed or removed, not retried more.
- Contributors who run `npm run e2e` need Chromium once: `npx playwright install chromium`.
- The tests cannot tell whether the real basemap, real tiles or real Photon work; those stay a manual check.
- Firefox and Safari are not covered. MapLibre's own WebGL differences are not what this site's code is likely to break.
