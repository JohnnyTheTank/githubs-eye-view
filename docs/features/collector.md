# Collector

**What:** `collector/run.ts` runs every [Source](../GLOSSARY.md#source), cleans the [Features](../GLOSSARY.md#feature) and
writes the [Data directory](../GLOSSARY.md#data-directory).

**How it works**

1. Loads every `collector/sources/*.ts` ([ADR 0004](../adr/0004-one-file-per-source.md)) and checks that ids are unique and
   match file names.
2. Runs 8 sources at a time, each with a 180 s timeout, and passes them a context with download helpers and the
   [Gazetteer](../GLOSSARY.md#gazetteer).
3. Applies the [Feature cap](../GLOSSARY.md#feature-cap) as an [Even sample](../GLOSSARY.md#even-sample) and rounds
   coordinates ([ADR 0006](../adr/0006-feature-cap-and-rounding.md), [ADR 0024](../adr/0024-sample-instead-of-truncate.md)).
4. Writes `data/<id>.geojson` when there is data, and always writes `data/manifest.json` with each layer's
   [Status](../GLOSSARY.md#status). Failures keep the old file ([ADR 0007](../adr/0007-failure-isolation.md)), and so does
   a result that collapsed to under a tenth ([ADR 0023](../adr/0023-hold-back-collapsed-results.md)).
5. Asks GitHub for the [Upstream date](../GLOSSARY.md#upstream-date) of what each source read
   ([ADR 0025](../adr/0025-upstream-date.md)).

**Commands**

- `npm run collect`: all sources.
- `npm run collect -- --only a,b`: selected sources; the other manifest entries are kept.
- `npm run collect -- --new`: only sources the manifest does not know yet (combines with `--only`).
- `npm run report`: the [Run report](../GLOSSARY.md#run-report) of the last run.
- Set `GITHUB_TOKEN` (for example `GITHUB_TOKEN=$(gh auth token)`) so sources that list folders through the GitHub API are
  not rate-limited. Without it upstream dates are not updated.

**Code:** `collector/run.ts`, `collector/lib/`.
