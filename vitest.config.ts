import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // The Playwright specs in e2e/ run with `npm run e2e`.
    exclude: ["e2e/**", "node_modules/**"],
    testTimeout: 30_000,
  },
});
