# 0050: Say which sources need attention, in one issue

- Status: Accepted
- Date: 2026-12-11

## Context

[ADR 0007](0007-failure-isolation.md) keeps the last good data when a source fails, and [ADR 0025](0025-upstream-date.md)
shows when an upstream last changed. Both are visible to whoever opens the manifest or the layer panel; nothing told the
maintainer. On 11 December 2026, 30 of 605 datasets had an upstream date older than 7 days, 8 older than 30, 4 older
than 90, and 2 were empty. The [Run report](../GLOSSARY.md#run-report) listed them in the log of the run, and the
workflow opened one issue per source that had failed for 3 days. That is the wrong shape for the rest: 8 stale and 2
empty sources would have meant 10 issues, and a broken token or network could open dozens.

A single age limit does not fit either. A reference list (the beacons of the world, the ferry routes of a sea) is right
although its repository has not changed for a year; a feed that updates every day is broken after a week.

## Decision

- A pure classifier (`collector/lib/health.ts`) reads the manifest and names the sources that need attention
  ([Source health](../GLOSSARY.md#source-health)): **failing** (error for 3 days or more), **empty** (no data for 7 days
  or more) and **stale** (upstream unchanged for longer than its limit). One finding per source, the worst first.
- The limit for stale comes from the source's optional `cadence` in `defineSource()`: `daily` 7 days, `weekly` 21,
  `monthly` 75, `yearly` 400, `static` never. Without a cadence it is 30 days, as the layer panel's
  [Stale](../GLOSSARY.md#stale) mark. The cadence is copied into the manifest so the report needs no source files.
- Empty needs a start date like failing has one: `emptySince` in the manifest. An older manifest has none; the
  first run after this change sets it.
- The run report gets a section with these sources. `npm run report -- --issues` keeps **one** issue,
  "Sources needing attention" with the label `source-health`, with a table per kind. It is the only issue the workflow
  writes, replacing the issue per failing source:
  - it is opened when something needs attention, rewritten silently while it does, and closed when nothing does;
  - sources that left the list are ticked off under "Recovered" for 14 days;
  - closing it by hand means "I know": it stays closed until a source is on the list that was not before, then the same
    issue is reopened, never a second one;
  - at most 100 rows, so a total outage cannot exceed the size limit of an issue.
    What the issue knows from the run before is a comment in its own body.
- The workflow does this in its own job `health`, after `collect`, with `issues: write` and `contents: read` only. The
  `collect` job, which runs 555 parsers on outside data, no longer has `issues: write`. The job installs without
  install scripts and does not stop the day when it fails.

## Consequences

- The maintainer gets one notification when the list first has something, and one when a new source joins a closed
  issue; the daily rewrite does not notify.
- Setting `cadence` is a judgement. A wrong `static` hides a dead reference list; failing and empty are still reported.
- The layer panel still marks every layer after 30 days, whatever its cadence: the mark says "unchanged", the issue says
  "unchanged for longer than it should".
- An empty source is reported even when empty is right (no sightings at the moment). The issue says it; the
  maintainer decides.
- Issues that the earlier mechanism opened ("Source failing: …", label `source-failing`) are no longer updated or
  closed by the workflow.
