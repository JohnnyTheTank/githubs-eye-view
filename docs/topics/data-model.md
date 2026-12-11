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
      "description": "…",
      "style": "point", // see Glossary: Style
      "color": "#ff6b3d",
      "unit": "magnitude",
      "license": "unspecified",
      "count": 38,
      "status": "ok", // ok | empty | error (see Glossary: Status)
      "error": "…", // only when status = error
      "updatedAt": "…", // last run that produced data
      "checkedAt": "…" // last run that tried
    }
  ]
}
```

## `data/<id>.geojson`

A GeoJSON FeatureCollection. Geometries are Point, LineString, MultiLineString, Polygon or MultiPolygon with coordinates
rounded to 4 decimals. Properties follow [Feature properties](../GLOSSARY.md#feature-properties):

| Property | Type    | Meaning                                                  |
| -------- | ------- | -------------------------------------------------------- |
| `title`  | string  | Popup heading                                            |
| `value`  | number? | Drives marker size (normalised per layer in the browser) |
| `label`  | string? | Short display of the value, e.g. `M4.6` or `€0.52/kWh`   |
| `time`   | string? | ISO 8601 time of the observation                         |
| `url`    | string? | Link to details                                          |
| `extra`  | object? | A few raw fields, shown as a table                       |

The types are defined in `collector/lib/define.ts` (collector) and `web/config.ts` (browser).
