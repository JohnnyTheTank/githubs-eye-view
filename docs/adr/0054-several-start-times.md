# 0054: Several start times a day, one collection

- Status: Accepted
- Date: 2026-12-13
- Replaces the single start time of [ADR 0002](0002-daily-collection-in-github-actions.md)

## Context

The [Daily workflow](../GLOSSARY.md#daily-workflow) was scheduled once a day, at 05:00 UTC. GitHub does not promise to
start scheduled runs on time: the run of 2026-12-11 began at 21:44 UTC, the one of 2026-12-12 at 20:29 UTC. The
[Data archive](../GLOSSARY.md#data-archive) has one file per UTC day, so a run that starts after midnight leaves a gap in
the [Time slider](../features/time-slider.md) that cannot be filled later. A run that failed was not repeated either.

## Decision

- The workflow has four start times: 03:17, 07:17, 11:17 and 15:17 UTC. They are off the full hour, when GitHub is
  busiest.
- A short job `due` comes first. It reads the manifest of the published site (`npm run due`). If that is from today
  (UTC), the run ends there. Otherwise, or when the manifest cannot be read, the run collects.
- It asks the published site, not the repository: a day that was committed but not deployed is tried again.
- A run by hand always collects.
- The archive is named after the day the collection began, not the day it was uploaded.

## Consequences

- Still one collection, one commit and one archive a day; the sources are not asked more often.
- A failed run is tried again at the next start time.
- A day is lost only if all four runs are late or fail. GitHub's delay itself stays what it is, and its cause is not known.
- Up to three short runs a day show up in Actions without having collected anything.
- A run that starts within minutes of a deploy may still see the old manifest in the cache of GitHub Pages and collect a
  second time. That does no harm: the archive of the day is replaced.
