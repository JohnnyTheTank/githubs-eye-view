# Running locally

Requirements: Node 22.12+, npm, optionally the GitHub CLI (`gh`) for a token.

```bash
npm install
npm run restore                                   # current data from the live site, or:
GITHUB_TOKEN=$(gh auth token) npm run collect   # fills data/ (takes a few minutes)
npm run dev                                       # http://localhost:5173
```

Other commands:

| Command                          | What it does                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------- |
| `npm run collect -- --only <id>` | Runs one source                                                               |
| `npm run report`                 | Summarises the failed and empty sources of the last run                       |
| `npm run docs:sources`           | Regenerates [docs/sources.md](../sources.md) and the numbers in the README    |
| `npm run gazetteer`              | Rebuilds the [Gazetteer](../GLOSSARY.md#gazetteer) tables                     |
| `npm run screenshots`            | Retakes the README and link-preview pictures (needs `npm run dev` and Chrome) |
| `npm test`                       | Unit tests (Vitest)                                                           |
| `npm run e2e`                    | [End-to-end tests](end-to-end-tests.md) in Chromium                           |
| `npm run typecheck`              | TypeScript check                                                              |
| `npm run lint`                   | Biome                                                                         |
| `npm run build`                  | Production build into `dist/`, including the data files                       |
