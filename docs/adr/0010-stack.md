# 0010: TypeScript, Vite, Vitest and Biome

- Status: Accepted
- Date: 2026-12-11

## Context

The maintainer's other projects use TypeScript on Node 22+, `tsx`, Vite, Vitest and Biome.

## Decision

Use the same stack: TypeScript everywhere (collector and web), `tsx` to run the collector without a build step, Vite for
the web app, Vitest for tests and Biome for linting and formatting. Runtime dependencies are kept small: `maplibre-gl` in
the browser; `papaparse`, `fast-xml-parser`, `fflate` and `satellite.js` in the collector.

## Consequences

- One toolchain for the whole repository; `npm test`, `npm run typecheck` and `npm run lint` cover everything.
