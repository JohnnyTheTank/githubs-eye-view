# Data archive

**What:** every day's data is kept ([ADR 0029](../adr/0029-daily-archive.md)).

- **Download:** the [releases](https://github.com/JohnnyTheTank/githubs-eye-view/releases) `archive-2026`, `archive-2027`,
  … hold one `data-YYYY-MM-DD.tar.gz` per day, with the manifest and every source's GeoJSON.
- **On the site:** the last 13 days before the current one, as [Map files](../GLOSSARY.md#map-file):
  `data/history/index.json` lists the days (an empty list while there are none), `data/history/<day>/map/<layer>.json` holds a layer as it was. They use
  today's layers and merge rules; their popups hold name and value only. The [Time slider](time-slider.md) shows them.
- The archive starts with the first daily run that has this feature; nothing older exists.

- **Series:** from the same days the build derives, per feature, its value over the last days
  (`data/series/`), shown in [Popups](popups.md) ([ADR 0043](../adr/0043-series-per-feature.md)).

**Code:** `.github/workflows/collect.yml` (upload), `collector/history.ts` (download, `npm run history`),
`vite.config.ts` (`writeHistory`).
