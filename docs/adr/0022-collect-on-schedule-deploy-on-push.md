# 0022: Collect on a schedule, deploy on push

- Status: Accepted
- Date: 2026-12-11
- Replaces the "every push to `main`" trigger of [ADR 0002](0002-daily-collection-in-github-actions.md)

## Context

Every push ran the full collection and committed the manifest: documentation changes asked hundreds of repositories for
data, half of the history was "data: daily collection" commits, and the code was only type-checked after the commit.
Lint did not run at all, and a failing source was visible only to someone who opened the run log.

## Decision

Collection happens daily (or by hand; the start times are in [ADR 0054](0054-several-start-times.md)). A push only publishes: checks first, then the published data with the changed
and new sources collected on top, without a commit. Pull requests run the same checks. Both publishing workflows share
one queued concurrency group. A source that fails for three days gets a GitHub issue.

## Consequences

- One data commit a day; a push is live in a few minutes.
- A push relies on the published site for its data. If that cannot be downloaded the deploy fails, and the daily run
  has to rebuild it.
- Changes to shared collector code show in the data only after the next daily run.
- A partial run keeps the manifest's `generatedAt`: "collected … ago" always means the last full run.
