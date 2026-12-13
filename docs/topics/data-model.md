# Data model

## `data/manifest.json`

```jsonc
{
  "generatedAt": "2026-12-11T05:03:12.000Z",
  "sources": [
    {
      "id": "usgs-earthquakes", // file name of the layer
      "name": "Earthquakes M2.5+ (USGS)",
      "repo": "simonw/usgs-scraper",
      "category": "nature", // see Glossary: Category
      "theme": "hazards", // see Glossary: Theme
      "description": "…",
      "style": "point", // see Glossary: Style
      "color": "#ff6b3d",
      "unit": "magnitude",
      "license": "unspecified",
      "count": 38,
      "status": "ok", // ok | empty | error | held (see Glossary: Status)
      "error": "…", // only when status = error
      "updatedAt": "…", // last run that produced data
      "checkedAt": "…", // last run that tried
      "upstreamAt": "…", // see Glossary: Upstream date; missing when unknown
      "cadence": "static", // only when the source sets one (Glossary: Cadence)
      "failingSince": "…", // only when status = error: start of the series of failures
      "emptySince": "…", // only when status = empty: start of the series of empty runs
      "heldSince": "…", // only when status = held
      "heldCount": 3 // only when status = held: features of the result that was not taken
    }
  ]
}
```

## `data/<id>.geojson`

A GeoJSON FeatureCollection. Geometries are Point, LineString, MultiLineString, Polygon or MultiPolygon with coordinates
rounded to 4 decimals. Properties follow [Feature properties](../GLOSSARY.md#feature-properties):

| Property    | Type    | Meaning                                                       |
| ----------- | ------- | ------------------------------------------------------------- |
| `title`     | string  | Popup heading                                                 |
| `value`     | number? | Drives marker size (normalised per layer at build time)       |
| `label`     | string? | Short display of the value, e.g. `M4.6` or `€0.52/kWh`        |
| `time`      | string? | ISO 8601 time of the observation                              |
| `url`       | string? | Link to details                                               |
| `image`     | string? | https address of a [Live image](../GLOSSARY.md#live-image)    |
| `extra`     | object? | A few raw fields, shown as a table                            |
| `key`       | string? | [Feature key](../GLOSSARY.md#feature-key), set by the source  |
| `firstSeen` | string? | [First seen](../GLOSSARY.md#first-seen), set by the collector |

The types are defined in `collector/lib/define.ts` (collector) and `web/config.ts` (browser).

## Files the browser reads

Derived from the GeoJSON at build time ([ADR 0015](../adr/0015-compact-map-files.md)), types in `web/lib/mapdata.ts`:

- `data/layers.json` ([Catalogue](../GLOSSARY.md#catalogue)): the layers shown in the browser, each with its member sources
  (types in `web/lib/catalogue.ts`). Feature property `_s` is the index of the source within a merged layer.
- `data/map/<id>.json` ([Map file](../GLOSSARY.md#map-file)): `n`, then `pt` (flat `[lon, lat, …]` in 1/10000 degree and
  sizes 0..100), `ln` and `pg` (delta-encoded, simplified lines and polygon rings), and `r`: per source of the layer the
  values behind size 0 and 100 (`lo`, `hi`, with `below`/`above` when outliers are cut off), for the size key; `new`:
  indexes of the [New](../GLOSSARY.md#new-feature) features. The catalogue counts them per layer in `fresh`.
- `data/history/index.json` (`days`, oldest first), `data/history/<day>/map/<id>.json` and
  `data/history/<day>/details/<id>/<n>.json` (`title`, `label`, `value`, `_s` only): past days
  ([Time slider](../features/time-slider.md)).
- `data/series/index.json` (layer id → numbers of the chunks that have series) and `data/series/<id>/<n>.json`
  ([Series](../GLOSSARY.md#series)): `d` the days, oldest first with the latest data last, and `s` per feature of the
  chunk (index into the layer) one value per day, `null` where the feature was not there. Types in `web/lib/series.ts`.
- `data/details/<id>/<n>.json` ([Detail chunk](../GLOSSARY.md#detail-chunk)): the properties of features `250·n` and up.
