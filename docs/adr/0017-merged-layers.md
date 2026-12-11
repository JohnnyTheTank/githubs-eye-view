# 0017: Merge sources that show the same kind of thing into one layer

- Status: Accepted
- Date: 2026-12-11

## Context

With 293 sources the panel listed eight earthquake feeds, sixteen power outage feeds and two kinds of bear sightings
side by side. A visitor wants "earthquakes", not one agency at a time.

## Decision

`collector/lib/groups.ts` names the [Merged layers](../GLOSSARY.md#merged-layer) and their member sources. Sources stay
as they are (one file, one collector, one `data/<id>.geojson`); the build combines them into one
[Map file](../GLOSSARY.md#map-file) and writes the resulting list of layers to `data/layers.json`. Each feature keeps a
reference to its source, so popups still name and link the right repository and use its unit. Sizes are normalised per
source, because values of different sources are not comparable. Earthquakes are additionally deduplicated: the same
quake reported by a second agency within 60 km and 3 minutes is dropped, the member listed first wins.

Sources are only merged when a dot means the same thing. Measured GPS jamming and official warning areas stay apart.

## Consequences

- 293 datasets appear as 173 layers; all of them are still collected, credited and downloadable.
- Links and remembered selections that name a merged source open the merged layer.
- A merged layer has one colour; which source a dot belongs to is visible in the popup.
- A new source that fits an existing group has to be added to it.
