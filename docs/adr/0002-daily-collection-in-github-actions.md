# 0002: Collect daily in GitHub Actions and commit the result

- Status: Accepted; committing the layer files was replaced by [ADR 0014](0014-layer-data-on-the-site.md), the push trigger by [ADR 0022](0022-collect-on-schedule-deploy-on-push.md), the single start time by [ADR 0054](0054-several-start-times.md)
- Date: 2026-12-11

## Context

The browser could fetch 100+ raw files directly, but they come in dozens of formats and sizes (some over 20 MB), need
geocoding and would make the page slow and fragile.

## Decision

The [Collector](../GLOSSARY.md#collector) runs in the [Daily workflow](../GLOSSARY.md#daily-workflow) (cron 05:00 UTC, plus
manual runs and every push to `main`). It normalises every source to GeoJSON, writes the
[Data directory](../GLOSSARY.md#data-directory) and commits it. The same workflow builds and deploys the site.

## Consequences

- The page loads small, uniform files and works even when a source is down that day.
- The repository itself becomes a git-scraping repository: `data/` has a full history of every layer.
- Data is at most ~24 hours old; sources that update every few minutes are shown as daily snapshots.
- Repository size grows with every run; if it gets too big we can move `data/` to a separate branch.
