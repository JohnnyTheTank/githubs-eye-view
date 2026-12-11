# 0015: Send the browser compact map files and fetch details on click

- Status: Accepted
- Date: 2026-12-11
- Extends [ADR 0012](0012-lazy-layer-loading.md)

## Context

With 293 sources the layer files are 43 MB (4.9 MB compressed). The twelve to twenty layers shown at start were 6.5 MB that
the browser had to parse. Almost all of it is popup text that nobody reads until they click.

## Decision

The build derives two things from each `data/<id>.geojson`:

- a [Map file](../GLOSSARY.md#map-file) `data/map/<id>.json`: integer coordinates and a size per feature, with lines and
  polygon rings simplified to about 500 m;
- [Detail chunks](../GLOSSARY.md#detail-chunk) `data/details/<id>/<n>.json`: the properties of 250 features each, fetched
  on the first click.

The full GeoJSON stays on the site: it is the open-data download and what `npm run restore` reads. The format lives in
`web/lib/mapdata.ts`, shared by the build and the app.

## Consequences

- All layers together are 3.5 MB (1.2 MB compressed) instead of 43 MB; the start layers are under 0.7 MB parsed.
- A popup appears a moment after the click, once its chunk has arrived.
- Hovering can only show the layer name.
- The published site holds about 80 MB in some 1 300 files, well within GitHub Pages limits.
