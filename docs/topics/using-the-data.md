# Using the data

Everything the map shows is also available as plain files on the published site. There is no key, no sign-up and no
server: the files are static, and browsers may fetch them from any origin.

Base address: `https://johnnythetank.github.io/githubs-eye-view/data/`

| File                  | What it holds                                                                          |
| --------------------- | -------------------------------------------------------------------------------------- |
| `manifest.json`       | One entry per [Source](../GLOSSARY.md#source): repository, licence, count, status, age |
| `<source id>.geojson` | That source's [Features](../GLOSSARY.md#feature) as GeoJSON                            |
| `layers.json`         | The [Catalogue](../GLOSSARY.md#catalogue): the layers as shown, with merged sources    |

```bash
curl -s https://johnnythetank.github.io/githubs-eye-view/data/manifest.json
curl -s https://johnnythetank.github.io/githubs-eye-view/data/usgs-earthquakes.geojson
```

The fields are described in the [Data model](data-model.md).

## Feeds

What is new, as Atom: `https://johnnythetank.github.io/githubs-eye-view/feed/new.xml` for the OSINT layers and
`feed/<layer id>.xml` for one layer. Subscribe in any feed reader. See [Feeds](../features/feeds.md).

## Parquet: one table per day

Each day of the [Data archive](../features/archive.md) is also one flat table, a Parquet file in the same release:
`https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-YYYY-MM-DD.parquet` (about 10 MB; the
earliest day is the first one that has the file, see the [releases](https://github.com/JohnnyTheTank/githubs-eye-view/releases)).
It holds every [Feature](../GLOSSARY.md#feature) of the day, sorted by layer ([ADR 0052](../adr/0052-parquet-archive.md)).

| Column                                         | Type                | Meaning                                                                                             |
| ---------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------- |
| `day`                                          | date                | The day of the archive                                                                              |
| `layer_id`                                     | text                | The [Layer](../GLOSSARY.md#layer) as shown on the map: a merged layer, else the same as `source_id` |
| `source_id`                                    | text                | The [Source](../GLOSSARY.md#source), as in the manifest                                             |
| `key`                                          | text, may be null   | The [Feature key](../GLOSSARY.md#feature-key), where the source gives one                           |
| `title`                                        | text                | Popup heading                                                                                       |
| `lon`, `lat`                                   | double              | The point; for a line its middle vertex, for an area the mean of its outer ring's vertices          |
| `geometry_type`                                | text                | `Point`, `LineString`, `MultiLineString`, `Polygon` or `MultiPolygon`                               |
| `geometry`                                     | geometry (WKB)      | The real shape. WKB bytes in pandas and Arrow, a `GEOMETRY` in DuckDB                               |
| `value`                                        | double, may be null | Number behind the marker size, in the layer's `unit`                                                |
| `label`                                        | text, may be null   | Short display of the value                                                                          |
| `time`                                         | timestamp (UTC)     | Time of the observation; null when unknown                                                          |
| `url`                                          | text, may be null   | Link to details                                                                                     |
| `first_seen`                                   | timestamp (UTC)     | [First seen](../GLOSSARY.md#first-seen); null when the feature was there for longer than we know    |
| `theme`, `category`, `unit`, `license`, `repo` | text                | What the [Manifest](../GLOSSARY.md#manifest) says about the source                                  |
| `extra`                                        | JSON                | The few raw fields of the feature, as an object; null when there are none                           |

The rows are the same features as in the GeoJSON files, with the same [privacy rule](../adr/0008-privacy.md): nothing in
the table is missing from, or added to, what the map shows.

**DuckDB** reads the file straight from the release, fetching only the columns and row groups a query needs:

```sql
-- Features per theme
SELECT theme, count(*) AS features
FROM read_parquet('https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-12.parquet')
GROUP BY theme ORDER BY features DESC;

-- The strongest earthquakes of the day, with a field from `extra`
SELECT title, value, time, extra->>'depth_km' AS depth_km
FROM read_parquet('https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-12.parquet')
WHERE source_id = 'usgs-earthquakes'
ORDER BY value DESC LIMIT 10;

-- New since a time, across several days at once
SELECT day, layer_id, count(*) AS new_features
FROM read_parquet([
  'https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-12.parquet',
  'https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-13.parquet'])
WHERE first_seen >= TIMESTAMP '2026-12-12'
GROUP BY ALL ORDER BY new_features DESC;
```

A spatial query needs the `spatial` extension. DuckDB 2.0 asks for the axis order first (older versions do not have
that setting; leave the line out there):

```sql
INSTALL spatial; LOAD spatial;
SET geometry_always_xy = true;

-- Everything within 50 km of Berlin, per layer (points by `lon`/`lat`)
SELECT layer_id, count(*) AS features
FROM read_parquet('https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-12.parquet')
WHERE ST_Distance_Sphere(ST_Point(lon, lat), ST_Point(13.405, 52.52)) < 50000
GROUP BY layer_id ORDER BY features DESC;

-- Everything whose shape touches a box over Germany (west, south, east, north), lines and areas included
SELECT layer_id, count(*) AS features
FROM read_parquet('https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-12.parquet')
WHERE ST_Intersects(geometry, ST_MakeEnvelope(5.9, 47.3, 15.0, 55.1))
GROUP BY layer_id ORDER BY features DESC;
```

Without the extension, a box on `lon` and `lat` (`WHERE lon BETWEEN 5.9 AND 15 AND lat BETWEEN 47.3 AND 55.1`) does the
same for the representative points.

**pandas** (with `pyarrow`) reads a file, and only the columns or rows it is asked for. Download it first, which needs no extra
package for web addresses:

```python
import urllib.request
import pandas as pd

url = "https://github.com/JohnnyTheTank/githubs-eye-view/releases/download/archive-2026/data-2026-12-12.parquet"
urllib.request.urlretrieve(url, "day.parquet")

df = pd.read_parquet("day.parquet", columns=["source_id", "title", "lon", "lat", "value", "time"])
print(df[df.source_id == "usgs-earthquakes"].sort_values("value", ascending=False).head(10))

# With the shapes, as a GeoDataFrame (pip install geopandas)
import geopandas as gpd
import shapely

full = pd.read_parquet("day.parquet", filters=[("source_id", "==", "usgs-earthquakes")])
quakes = gpd.GeoDataFrame(full.drop(columns="geometry"), geometry=shapely.from_wkb(full["geometry"]), crs="EPSG:4326")
```

`extra` is JSON text in pandas: `json.loads` it per source, or use DuckDB's `extra->>'key'`.

## What to expect

- The files are replaced once a day, and for new or changed sources with a release ([Daily workflow](../features/daily-workflow.md)). Older days are in the
  [Data archive](../features/archive.md), as GeoJSON tarballs and as [Parquet](#parquet-one-table-per-day).
- A source that failed or was held back keeps its last good file; its manifest entry says so.
- `upstreamAt` in the manifest says when the repository's data last changed.
- Ids and formats can change without notice, and a source can disappear.

## Licences

The data belongs to the linked repositories and their upstream publishers, not to this project. Check the `license`
field and the repository before you reuse anything; some data is for non-commercial use only. See
[Licences and attribution](licences-and-attribution.md).
