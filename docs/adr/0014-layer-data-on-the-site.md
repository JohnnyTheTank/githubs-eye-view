# 0014: Keep layer data on the published site, not in git

- Status: Accepted
- Date: 2026-12-11
- Supersedes the "commit the result" part of [ADR 0002](0002-daily-collection-in-github-actions.md)

## Context

With more than 250 sources the layer files are tens of megabytes. Committing them every day would grow the repository by
hundreds of megabytes a month.

## Decision

Only the [Manifest](../GLOSSARY.md#manifest) and the [Source catalogue](../sources.md) are committed. Each run of the
[Daily workflow](../GLOSSARY.md#daily-workflow) first downloads the layers of the published site (`npm run restore`), then
collects, then deploys. A failing source therefore still keeps its last good data. Pushes no longer collect everything
([ADR 0022](0022-collect-on-schedule-deploy-on-push.md)).

## Consequences

- The repository stays small. The daily manifest commit also keeps GitHub from pausing the schedule for inactivity.
- There is no history of layer data in git any more.
- If the site is unreachable during a run, failing sources lose their previous data for that day.
- `npm run restore` gives developers the current data without a full collection run.
