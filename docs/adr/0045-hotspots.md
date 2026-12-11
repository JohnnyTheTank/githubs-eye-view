# 0045: Hotspots: where several themes light up on the same day

- Status: Accepted
- Date: 2026-12-11

## Context

The site holds hundreds of layers, and the interesting story is often not one layer but several at once: air-raid
alerts, a power outage and GPS jamming in the same region. Nothing on the site points a visitor at such places; they
would have to switch layers on and look. The [Area filter](../GLOSSARY.md#area-filter) ([ADR 0037](0037-area-filter.md))
can show everything around a place, but only when the visitor already knows the place.

## Decision

The build finds the [Hotspots](../GLOSSARY.md#hotspot) of the day and writes them to `data/hotspots.json`; the
browser fetches the file the first time the visitor opens the Hotspots list ([ADR 0012](0012-lazy-layer-loading.md)
applies to it too). The scoring is a pure function in `web/lib/hotspots.ts`, called from `vite.config.ts`:

- The world is gridded in 1° cells. For every layer, the build counts the features in each cell. A point counts where it
  lies; a line or an area counts at the centre of its bounding box when that box is at most 4° wide (a longer one says
  nothing about one place).
- Only the layers of the [OSINT lens](../GLOSSARY.md#lens) take part. This is how the lens is weighted: city data (bus
  stops, street trees, shop listings) is dense in every large city and would make every large city a hotspot, so
  everything outside the lens weighs nothing. The lens is also the project's own definition of what is worth watching
  ([ADR 0036](0036-osint-positioning.md)).
- Points at a country's centre are dropped. Country-level data sits there ([ADR 0011](0011-regions-as-points.md)), and
  five such layers would put a hotspot at the middle of Switzerland.
- A layer's weight in a cell is how rare the layer is (`ln(1 + lit cells / the layer's cells)`: a layer that is lit
  nearly everywhere says little), times `1 + 0.25·log10(features in the cell)`. A cell's score is the sum.
- A cell needs at least three distinct [themes](../GLOSSARY.md#theme) to count. Cells within two cells of a better one
  merge into it. The best 20 are kept.
- Each hotspot carries its layers with their counts, its themes, the cell with a 0.5° margin as the area for the
  Area filter, and the name of a nearby city from the [Gazetteer](../GLOSSARY.md#gazetteer): the biggest of those
  within 50 km, else the nearest within 150 km, else none (the list then shows coordinates).

A click on a hotspot flies there, switches on exactly its layers and sets the Area filter to its area once the camera
has arrived.

## Consequences

- The file holds only cell centres, layer ids, theme ids, counts and city names. No private individuals appear in it
  ([ADR 0008](0008-privacy.md)): the layers it is built from have passed that rule already, and nothing but counts and
  places leaves them. City names come from the gazetteer, not from features.
- The file is a few kilobytes and is fetched only when asked for, so the first view and the code budget are untouched.
- The result is a pointer, not a finding. A hotspot says that layers coincide in a cell. Some coincidences are plain
  geography: a port has ship positions, navigation warnings and GPS jamming. The list shows the layers so the visitor
  can judge.
- The weights are a first guess, tuned on the data of December 2026 by reading the result. They live in one file with
  tests, and are easy to change.
- Hotspots are of the latest data only; past days of the [Time slider](../features/time-slider.md) have none.
