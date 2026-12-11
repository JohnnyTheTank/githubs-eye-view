import { defineConfig } from "@playwright/test";

/** Port of the preview server; not Vite's usual ones, so a running `npm run dev` or `npm run preview` is left alone. */
const PORT = 4179;

/**
 * End-to-end smoke tests (docs/topics/end-to-end-tests.md, ADR 0049): a real Chromium against the production build of
 * the site with a tiny fixture dataset, built into dist-e2e/ so `dist/` and `data/` are never touched.
 */
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.ts",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  // One retry in CI only: a test that needs it is reported as flaky and still leaves its trace.
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // English whatever the machine's language: the site follows the browser's.
    locale: "en-GB",
    colorScheme: "dark",
    // Camera moves finish at once, so a test never waits for an animation.
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      // The globe needs WebGL, also on a machine without a GPU (CI).
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: "npm run e2e:serve",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { E2E_PORT: String(PORT) },
  },
});
