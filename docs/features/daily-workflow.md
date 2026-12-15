# Daily workflow

How the site is kept up to date. Three GitHub Actions workflows share the work
([ADR 0022](../adr/0022-collect-on-schedule-deploy-on-push.md), [ADR 0009](../adr/0009-github-pages-hosting.md),
[ADR 0014](../adr/0014-layer-data-on-the-site.md)).

| Workflow      | Runs                                       | What it does                          |
| ------------- | ------------------------------------------ | ------------------------------------- |
| `collect.yml` | daily (UTC, see below), or "Run workflow"  | collects everything, commits, deploys |
| `deploy.yml`  | on every push to `main`, or "Run workflow" | checks the code and publishes it      |
| `ci.yml`      | on pull requests, and inside `deploy.yml`  | lint, types, test, e2e, build, size   |

`collect.yml` and `deploy.yml` never run at the same time; a run that has to wait is queued, not dropped.

## Collect and deploy (`collect.yml`)

The workflow starts at 03:17, 07:17, 11:17 and 15:17 UTC, because GitHub often starts scheduled runs hours late. The job
`due` (`npm run due`) ends a run when the published data is already from today (UTC), so only one of them collects; after
a failed run the next one tries again ([ADR 0054](../adr/0054-several-start-times.md)). "Run workflow" always collects.
Then:

1. `npm run restore -- --manifest`: download the published manifest and layers, so failing sources keep their last good
   data. On schedule with `--strict`: if the published data cannot be downloaded, the day's run stops and the site keeps
   yesterday's data ([ADR 0035](../adr/0035-collector-safeguards.md)).
2. `npm run collect` with `GITHUB_TOKEN`, then `npm run docs:sources`.
3. `npm run report`: the [Run report](../GLOSSARY.md#run-report) on the run's page in Actions, with the sources that need
   attention ([Source health](../GLOSSARY.md#source-health)) first.
4. Type-check and test, then commit `data/manifest.json`, `docs/sources.md` and the numbers in `README.md` as
   "data: daily collection" if they changed.
5. Upload the [Data archive](archive.md) of the day the collection began to the release of the year (only on `main`; a failure here does not stop
   the deploy): the tarball, then the same day as a Parquet file (`npm run parquet`, [ADR 0052](../adr/0052-parquet-archive.md)),
   whose failure or size over 150 MB is only a warning. The size of both goes to the run's summary. Then `npm run history`
   downloads the past days.
6. `npm run build`, `npm run size -- --warn` ([Size budget](../GLOSSARY.md#size-budget)) and deploy to GitHub Pages.

Then the job `health` (only on `main`, after `collect`, in parallel with `deploy`) runs `npm run report -- --issues` and
keeps **one** issue, "Sources needing attention" (label `source-health`)
([ADR 0050](../adr/0050-source-health-issue.md)):

- It lists the [failing, empty and stale](../GLOSSARY.md#source-health) sources in a table with the start date, the days and
  the error, 100 rows at most. The workflow rewrites it every day, which does not notify anyone.
- A source that works again is ticked off under "Recovered" for 14 days. When no source needs attention, the issue is
  closed.
- Closing it by hand means "I know": it stays closed until a source is on the list that was not before, then it is
  reopened. There is never more than one.
- A failure of this job does not fail the run or hold up the deploy.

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

**Permissions:** `collect.yml` has `contents: write` (commit, archive release) and `pages: read` (`configure-pages`). Its `deploy` job alone gets
`pages: write` and `id-token: write`, and its `health` job alone `issues: write` (with `contents: read`), so the job that
runs the sources can neither publish nor write issues. `deploy.yml` reads the repository and the Pages settings; again only its `deploy`
job may write. Both `deploy` jobs stop after 15 minutes, so a hung deploy does not hold up the next run. `ci.yml` cancels
its run for a pull request when a newer push arrives.

**Dependencies:** Dependabot proposes npm and Actions updates every week (`.github/dependabot.yml`), npm releases
only once they are 5 days old. `@types/node` stays on the major version of the Node the workflows run.
