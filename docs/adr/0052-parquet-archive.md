# 0052: Offer the data archive as Parquet

- Status: Accepted
- Date: 2026-12-11

## Context

The [daily archive](0029-daily-archive.md) is a tarball of one GeoJSON file per source. To ask a question across sources
("every feature within 50 km of Berlin", "how many features per theme") one has to unpack 540 files and write code for
the differences between them. People who work with data use DuckDB, pandas or R, and those read Parquet directly, from a
URL, and read only the columns and row groups they need.

## Decision

Next to `data-YYYY-MM-DD.tar.gz` the daily workflow uploads `data-YYYY-MM-DD.parquet` to the same yearly release: one
flat table per day (a [Parquet archive](../GLOSSARY.md#parquet-archive)). One file, not one per layer, so a query across
layers is a single read; the rows are ordered by layer and written in row groups of 20,000, so a query for one layer
reads little of it. The tarball stays: it is what the site builds the [Time slider](../features/time-slider.md) from.

- **Columns:** `day`, `layer_id` (the merged layer of [ADR 0017](0017-merged-layers.md), else the source), `source_id`,
  `key`, `title`, `lon`, `lat` (the point itself; the middle vertex of a line; the mean of the outer ring's vertices of an
  area, as the map does), `geometry_type`, `geometry` (WKB with Parquet's GEOMETRY type, so spatial tools get the real
  shape), `value`, `label`, `time`, `url`, `first_seen`, `theme`, `category`, `unit`, `license`, `repo`, `extra` (JSON).
  The names are in snake case, because SQL is the main way to read them.
- **Nothing is added.** The rows are the GeoJSON features of the day, so [ADR 0008](0008-privacy.md) holds as it does
  there: no source gives more here than in the GeoJSON, and a removal covers both
  ([Requesting removal](../topics/licences-and-attribution.md#requesting-removal)).
- **Writer:** [`hyparquet-writer`](https://github.com/hyparam/hyparquet-writer) (MIT, one dependency, `hyparquet`, by the
  same maintainers; pure JavaScript, no native binary or WebAssembly, so CI needs nothing but `npm ci`). Both are
  development dependencies, like the rest of the collector. Checked on 2026-12-11: releases every few days since 2026-10,
  the last on the day itself (we use 0.18.4, which is over five days old, as [Dependabot](../features/daily-workflow.md)
  does). Others considered: `parquet-wasm` (16 MB of WebAssembly for what is a small writer), `parquetjs-lite` (last
  release in 2022) and `@dsnp/parquetjs` (maintained, but 13 dependencies including an S3 client and two WebAssembly
  modules).
- **Compression:** GZIP, which Node brings (`zlib`), passed to the writer as its compressor; every reader understands it.
  The writer's default, Snappy, makes the day about 60 % larger (16 MB against 10 MB, re-encoded with
  another library on the day below); Zstandard and Brotli need packages we avoid.
- **Failure:** the upload is part of the step that uploads the tarball, after it. A Parquet file that cannot be written
  or uploaded, or is over 150 MB, is a warning in the log and leaves the run, the tarball and the deploy alone
  ([ADR 0007](0007-failure-isolation.md) in spirit). No file is written when it is over the limit.
- **Command:** `npm run parquet` writes it from `data/`; the code is `collector/lib/parquet.ts` (pure, tested) and
  `collector/parquet.ts`.

## Consequences

- The real size of 2026-12-11, 240,986 rows from 543 sources in 299 layers: **9.6 MB** as Parquet, against 8.1 MB as
  tarball, written in about 4 seconds. With both the release grows by about 18 MB a day, 6.5 GB a year. GitHub allows
  2 GiB per file and 1,000 files per release; two a day make 730 in a year.
- The archive starts as the Parquet file does: days before it exist only as tarballs.
- Times are UTC timestamps; one that cannot be read becomes null. `extra` stays a JSON text, so its keys are queried per
  source (`extra->>'depth_km'`). Polygons are as the sources gave them, a few not valid by the strict rules of spatial
  tools (5 of 6,012 on the day above).
- Columns are only added at the end, and removed ones are null, so queries over several days keep working; a change that
  cannot be that gentle gets an ADR.
- DuckDB 2.0 wants `SET geometry_always_xy = true` before spatial functions on this data; the examples say so.
