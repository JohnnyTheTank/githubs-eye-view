# Collector

**What:** `collector/run.ts` runs every [Source](../GLOSSARY.md#source), cleans the [Features](../GLOSSARY.md#feature) and
writes the [Data directory](../GLOSSARY.md#data-directory).

**How it works**

1. Loads every `collector/sources/*.ts` ([ADR 0004](../adr/0004-one-file-per-source.md)) and checks that ids are unique and
   match file names.
2. Runs 8 sources at a time, each with a 240 s timeout, and passes them a context with download helpers and the
   [Gazetteer](../GLOSSARY.md#gazetteer). When the time is up, the source's downloads are aborted. A download is tried
   three times on 429 and 5xx; a body over the limit (80 MB unless the source sets one) is stopped while it is read.
   A folder listing that GitHub cuts short makes the source fail instead of giving an old "newest" file
   ([ADR 0035](../adr/0035-collector-safeguards.md)).
3. Applies the [Feature cap](../GLOSSARY.md#feature-cap) as an [Even sample](../GLOSSARY.md#even-sample) and rounds
   coordinates ([ADR 0006](../adr/0006-feature-cap-and-rounding.md), [ADR 0024](../adr/0024-sample-instead-of-truncate.md)).
4. Writes `data/<id>.geojson` when there is data, and always writes `data/manifest.json` with each layer's
   [Status](../GLOSSARY.md#status). Failures keep the old file ([ADR 0007](../adr/0007-failure-isolation.md)), and so does
   a result that collapsed to under a tenth ([ADR 0023](../adr/0023-hold-back-collapsed-results.md)). A layer whose old
   file is missing has nothing to keep: its count becomes 0. [First seen](../GLOSSARY.md#first-seen) dates are only
   given when neither today's nor the previous result is a capped sample.
5. Notes in the manifest how long a source has been failing (`failingSince`) or empty (`emptySince`), and its
   [Cadence](../GLOSSARY.md#cadence) if it has one.
6. Asks GitHub for the [Upstream date](../GLOSSARY.md#upstream-date) of what each source read
   ([ADR 0025](../adr/0025-upstream-date.md)), for at most 5 minutes; the manifest is written either way.

**Commands**

- `npm run collect`: all sources.
- `npm run collect -- --only a,b`: selected sources; the other manifest entries are kept.
- `npm run collect -- --new`: only sources the manifest does not know yet (combines with `--only`).
- `npm run report`: the [Run report](../GLOSSARY.md#run-report) of the last run, with the sources that need attention first.
- `npm run report -- --issues [--dry-run]`: opens, updates or closes the one issue "Sources needing attention" (needs
  `gh`; `--dry-run` only says what it would do).
- Set `GITHUB_TOKEN` (for example `GITHUB_TOKEN=$(gh auth token)`) so sources that list folders through the GitHub API are
  not rate-limited. Without it upstream dates are not updated.

**Source health** ([ADR 0050](../adr/0050-source-health-issue.md)): `collector/lib/health.ts` names the sources that
need a person, from the manifest alone ([Source health](../GLOSSARY.md#source-health)):

| Kind    | When                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------- |
| failing | `error` for 3 days or more                                                                     |
| empty   | `empty` for 7 days or more                                                                     |
| stale   | upstream unchanged for longer than the limit of the source's [Cadence](../GLOSSARY.md#cadence) |

The limit is 7 days for `daily`, 21 for `weekly`, 75 for `monthly`, 400 for `yearly`, none for `static`, and 30 days
without a cadence. A source appears once, under its worst problem.

**Code:** `collector/run.ts`, `collector/report.ts`, `collector/lib/`.
