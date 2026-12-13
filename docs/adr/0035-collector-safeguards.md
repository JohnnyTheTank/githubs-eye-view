# 0035: Collector safeguards from the December 2026 audit

- Status: Accepted
- Date: 2026-12-11

## Context

An audit of the [Collector](../GLOSSARY.md#collector) found ways in which a run could lose or misstate data without an
error:

- The daily run restored the published data leniently. If the site or some layer files could not be downloaded, a
  source that then failed had no old file to keep, and its layer left the map although the manifest still counted it.
- After a capped day ([Feature cap](../GLOSSARY.md#feature-cap)), the next uncapped result was compared with an
  [Even sample](../GLOSSARY.md#even-sample). About one feature in nine that the sample had left out was marked new.
- `ctx.listDir()` used only the GitHub contents API, which returns at most 1,000 entries without saying so. The tenth
  round of sources added a fallback to the git trees API; that one, too, can cut a listing short (it says so).
- A source that timed out kept downloading in the background, and one request with its retries (about 183 s) could
  outlast the 180 s timeout, hiding the real error.
- [Upstream dates](../GLOSSARY.md#upstream-date) had no overall time limit. A hanging GraphQL API could run into the
  job's limit before the manifest was written.
- A body without `content-length` was read whole before its size was checked.

## Decision

- The scheduled run restores with `--strict`: when the published data cannot be downloaded, the run stops and the site
  keeps yesterday's data. A run started by hand stays lenient, to rebuild a broken site.
- A layer whose file is missing has nothing to keep: its count becomes 0 instead of the previous one.
- [First seen](../GLOSSARY.md#first-seen) dates are only given when neither result is capped. The cap stays an even
  sample (ADR 0024); sources that need stable samples use `sampleByKey` themselves (ADR 0032).
- `ctx.listDir()` fails when even the git trees API returns a truncated listing.
- A source has 240 s. When they are up, its requests are aborted. No backoff follows the last try.
- Upstream dates get 5 minutes in all; what is found by then is used.
- Downloads are read piece by piece and stopped once over their limit.

## Consequences

- On a day when the site cannot be reached at any start time ([ADR 0054](0054-several-start-times.md)), the map is not updated until the next run, or until someone
  runs "Collect and deploy" by hand.
- A layer that is capped on either of two days shows nothing new for that day.
- A folder of more than 100,000 files makes its source fail instead of showing old data as current.
