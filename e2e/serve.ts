/**
 * Builds the site from the fixture and serves the build with `vite preview`: what Playwright starts
 * (playwright.config.ts). The EYE_* variables are read by vite.config.ts; VITE_E2E makes the page expose its map as
 * `window.map`. They are set before Vite is imported, because the config reads them when it loads.
 */
export {};

process.env.EYE_DATA_DIR = "e2e/fixture/data";
process.env.EYE_HISTORY_DIR = "e2e/fixture/history";
process.env.EYE_OUT_DIR = "dist-e2e";
process.env.VITE_E2E = "1";

const { build, preview } = await import("vite");

await build({ logLevel: "warn" });
const server = await preview({
  logLevel: "warn",
  preview: { host: "localhost", port: Number(process.env.E2E_PORT ?? 4179), strictPort: true },
});
server.printUrls();
