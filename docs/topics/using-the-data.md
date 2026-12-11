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

## What to expect

- The files are replaced once a day, and for new or changed sources with a release ([Daily workflow](../features/daily-workflow.md)). Older days are in the
  [Data archive](../features/archive.md).
- A source that failed or was held back keeps its last good file; its manifest entry says so.
- `upstreamAt` in the manifest says when the repository's data last changed.
- Ids and formats can change without notice, and a source can disappear.

## Licences

The data belongs to the linked repositories and their upstream publishers, not to this project. Check the `license`
field and the repository before you reuse anything; some data is for non-commercial use only. See
[Licences and attribution](licences-and-attribution.md).
