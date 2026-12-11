# Daily workflow

**What:** `.github/workflows/collect.yml`, the [Daily workflow](../GLOSSARY.md#daily-workflow)
([ADR 0002](../adr/0002-daily-collection-in-github-actions.md), [ADR 0009](../adr/0009-github-pages-hosting.md),
[ADR 0014](../adr/0014-layer-data-on-the-site.md)).

**Triggers:** every day at 05:00 UTC, manually ("Run workflow"), and on pushes to `main`.

**Steps**

1. `npm ci`
2. `npm run restore`: download the layers of the published site, so failing sources keep their last good data.
3. `npm run collect` with `GITHUB_TOKEN`, then `npm run docs:sources`.
4. Commit `data/manifest.json`, `docs/sources.md` and the numbers in `README.md` as "data: daily collection" if they changed.
5. Type-check, test, `npm run build`, upload `dist/` and deploy to GitHub Pages.

**Permissions:** `contents: write` (commit the manifest), `pages: write` and `id-token: write` (deploy).
