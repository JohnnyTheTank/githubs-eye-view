# Daily workflow

**What:** `.github/workflows/collect.yml`, the [Daily workflow](../GLOSSARY.md#daily-workflow)
([ADR 0002](../adr/0002-daily-collection-in-github-actions.md), [ADR 0009](../adr/0009-github-pages-hosting.md)).

**Triggers:** every day at 05:00 UTC, manually ("Run workflow"), and on pushes to `main`.

**Steps**

1. `npm ci`, then `npm run collect` with `GITHUB_TOKEN` (scheduled and manual runs; pushes skip collection unless the
   commit message contains `[collect]`).
2. Commit `data/` and `docs/sources.md` as "data: daily collection" if anything changed.
3. Type-check, test, `npm run build`, upload `dist/` and deploy to GitHub Pages.

**Permissions:** `contents: write` (commit data), `pages: write` and `id-token: write` (deploy).
