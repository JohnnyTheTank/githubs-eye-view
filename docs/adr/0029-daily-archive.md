# 0029: Keep every day's data as a release asset

- Status: Accepted
- Date: 2026-12-11

## Context

The published site holds only the current data ([ADR 0014](0014-layer-data-on-the-site.md)). Comparing days, or showing
the past on the map, needs older data, and git is too small a place for it.

## Decision

The daily workflow uploads `data/` as `data-YYYY-MM-DD.tar.gz` to a GitHub release per year (`archive-2026`). One release
a year, because people who watch the repository are notified about releases. Each build downloads the last 13 days and
publishes their map files under `data/history/`.

## Consequences

- Anyone can download the past; the repository stays small.
- About 8 MB per day in the archive and 25 MB per day on the site (December 2026), well within the limits of GitHub
  releases and Pages.
- Data that must be removed has to be removed from the archives too
  ([Requesting removal](../topics/licences-and-attribution.md#requesting-removal)).
- A deploy downloads about 100 MB first. A day that cannot be downloaded is missing from that deploy.
