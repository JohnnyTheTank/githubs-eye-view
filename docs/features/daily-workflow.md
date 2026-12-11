# Daily workflow

How the site is kept up to date. Three GitHub Actions workflows share the work
([ADR 0022](../adr/0022-collect-on-schedule-deploy-on-push.md), [ADR 0009](../adr/0009-github-pages-hosting.md),
[ADR 0014](../adr/0014-layer-data-on-the-site.md)).

| Workflow      | Runs                                       | What it does                          |
| ------------- | ------------------------------------------ | ------------------------------------- |
| `collect.yml` | daily at 05:00 UTC, or "Run workflow"      | collects everything, commits, deploys |
| `deploy.yml`  | on every push to `main`, or "Run workflow" | checks the code and publishes it      |
| `ci.yml`      | on pull requests, and inside `deploy.yml`  | lint, type-check, test, build, size   |

`collect.yml` and `deploy.yml` never run at the same time; a run that has to wait is queued, not dropped.

## Collect and deploy (`collect.yml`)

1. `npm run restore -- --manifest`: download the published manifest and layers, so failing sources keep their last good
   data. On schedule with `--strict`: if the published data cannot be downloaded, the day's run stops and the site keeps
   yesterday's data ([ADR 0035](../adr/0035-collector-safeguards.md)).
2. `npm run collect` with `GITHUB_TOKEN`, then `npm run docs:sources`.
3. `npm run report`: the [Run report](../GLOSSARY.md#run-report) on the run's page in Actions.
4. Type-check and test, then commit `data/manifest.json`, `docs/sources.md` and the numbers in `README.md` as
   "data: daily collection" if they changed.
5. Upload the day's [Data archive](archive.md) to the release of the year (only on `main`; a failure here does not stop
   the deploy): the tarball, then the same day as a Parquet file (`npm run parquet`, [ADR 0052](../adr/0052-parquet-archive.md)),
   whose failure or size over 150 MB is only a warning. The size of both goes to the run's summary. Then `npm run history`
   downloads the past days.
6. `npm run build`, `npm run size -- --warn` ([Size budget](../GLOSSARY.md#size-budget)) and deploy to GitHub Pages.
7. `npm run report -- --issues`: open an issue "Source failing: `<id>`" (label `source-failing`) for a source that has
   failed for 3 days, at most 10 new ones per run; close it when the source delivers again or is removed.

## Deploy (`deploy.yml`)

A push publishes new code with the data that is already on the site; nothing is committed.

1. Runs `ci.yml`.
2. `npm run restore -- --manifest --strict`: stops the deploy if the published data cannot be downloaded, so a broken
   network never empties the map.
3. Collects only the sources whose file changed in the push and sources the manifest does not know yet. A change in a
   [Helper file](../GLOSSARY.md#helper-file) or in `collector/lib/` takes effect with the next daily run.
4. Downloads the past days (`npm run history`), builds, checks the [Size budget](../GLOSSARY.md#size-budget) of the data
   with a warning, and deploys.

If the published site itself is broken or gone, run "Collect and deploy" by hand: it rebuilds everything.

**Permissions:** `collect.yml` has `contents: write` (commit, archive release), `issues: write` (failure issues) and
`pages: read` (`configure-pages`). Only its `deploy` job gets `pages: write` and `id-token: write`, so the job that runs
the sources cannot publish anything. `deploy.yml` reads the repository and the Pages settings; again only its `deploy`
job may write. Both `deploy` jobs stop after 15 minutes, so a hung deploy does not hold up the next run. `ci.yml` cancels
its run for a pull request when a newer push arrives.

**Dependencies:** Dependabot proposes npm and Actions updates every week (`.github/dependabot.yml`), npm releases
only once they are 5 days old. `@types/node` stays on the major version of the Node the workflows run.
