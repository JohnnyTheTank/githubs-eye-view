# 0025: Show when the upstream data last changed

- Status: Accepted
- Date: 2026-12-11

## Context

The map showed when the [Collector](../GLOSSARY.md#collector) last read a source. That is always "today", even when the
repository stopped updating months ago, so dead data looked fresh.

## Decision

The collector notes which files each source requests (`ctx.raw()`, `ctx.listDir()`) and asks GitHub for their last
commit in batched GraphQL queries (`collector/lib/upstream.ts`). The newest of these is the
[Upstream date](../GLOSSARY.md#upstream-date), stored as `upstreamAt`. Where a source reads something else (a release
asset, a Pages site) or no file path was recorded, the repository's last push or release counts too. A layer whose data
has not changed for 30 days is marked [Stale](../GLOSSARY.md#stale). Without a token the step is skipped and earlier
dates are kept.

## Consequences

- The panel and the [source catalogue](../sources.md) show how old the data really is.
- Reference lists that rarely change (beacons, ferry routes) are marked too: the mark means "unchanged", not "wrong".
- A push date can be newer than the data (a dependency update in the same repository), so a dead source can look alive.
- A collection run costs a few dozen extra API requests.
