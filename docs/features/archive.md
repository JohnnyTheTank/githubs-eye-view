# Data archive

**What:** every day's data is kept ([ADR 0029](../adr/0029-daily-archive.md)).

- **Download:** the [releases](https://github.com/JohnnyTheTank/githubs-eye-view/releases) `archive-2026`, `archive-2027`,
  … hold one `data-YYYY-MM-DD.tar.gz` per day, with the manifest and every source's GeoJSON.
- **As a table:** from the day this feature started, each day is also there as `data-YYYY-MM-DD.parquet` in the same
  release ([ADR 0052](../adr/0052-parquet-archive.md)): one flat [Parquet archive](../GLOSSARY.md#parquet-archive) of
  every feature of the day, for DuckDB, pandas or R, without unpacking anything. About 10 MB for the 240,000 features of
  2026-12-11. The columns and examples are in [Using the data](../topics/using-the-data.md#parquet-one-table-per-day).
- **On the site:** the last 13 days before the current one, as [Map files](../GLOSSARY.md#map-file):
  `data/history/index.json` lists the days (an empty list while there are none), `data/history/<day>/map/<layer>.json` holds a layer as it was. They use
  today's layers and merge rules; their popups hold name and value only. The [Time slider](time-slider.md) shows them.
- The archive starts with the first daily run that has this feature; nothing older exists. The same holds for Parquet:
  earlier days are tarballs only. If the Parquet file cannot be written or is over 150 MB the day has only the tarball
  and the run's log a warning.

- **Series:** from the same days the build derives, per feature, its value over the last days
  (`data/series/`), shown in [Popups](popups.md) ([ADR 0043](../adr/0043-series-per-feature.md)).

**Code:** `.github/workflows/collect.yml` (upload), `collector/history.ts` (download, `npm run history`),
`vite.config.ts` (`writeHistory`), `collector/parquet.ts` and `collector/lib/parquet.ts` (`npm run parquet`).
