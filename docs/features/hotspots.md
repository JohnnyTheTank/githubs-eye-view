# Hotspots

**What:** the "Hotspots" button in the [Layer panel](../GLOSSARY.md#layer-panel) lists the
[Hotspots](../GLOSSARY.md#hotspot) of the day: up to 20 places where several themes light up at once, for example
air-raid alerts, a power outage and GPS jamming in the same region ([ADR 0045](../adr/0045-hotspots.md)).

- The button opens a list above the layers; its × (or the button again) closes it. The list is fetched on the first
  opening, so it costs nothing until asked for. If the file is missing or cannot be loaded, the list says so and the
  next opening tries again.
- Each entry has its rank, the nearest sizeable city and country (coordinates where no city is within 150 km), the
  emoji of its themes, how many themes and layers light up, and the first four layers by name with the number of the
  others.
- A click flies there (the cell with a margin, about 2° across), switches on exactly the layers of the hotspot, and,
  once the camera has arrived, sets the [Area filter](../GLOSSARY.md#area-filter): [Only what's here](area-filter.md)
  shows as pressed, layers without anything in the area go again, and the panel's counts are those of the area. The
  entry of the area now shown is marked. On phones the panel closes first.
- "Show all" in the panel, or the Only what's here button, ends the filter; the layers stay.
- The address carries the result like any [Share link](sharing.md): `layers=…&area=…`.

**How a hotspot is found** (the build, `vite.config.ts` with `web/lib/hotspots.ts`):

1. Only the layers of the [OSINT lens](../GLOSSARY.md#lens) count: everything else would make every big city a hotspot
   (bus stops, street trees).
2. The world is gridded in 1° cells. A layer is lit in a cell when it has a point there, or a line or area whose
   bounding box is at most 4° wide, counted at its centre. Points at a country's centre are left out: they stand for the
   whole country.
3. A layer weighs more the rarer it is, and a little more the more features it has in the cell. The cell's score is the
   sum of its layers' weights.
4. A cell needs at least three distinct [themes](../GLOSSARY.md#theme). Cells next to a better one merge into it; the
   best 20 are kept and written to `data/hotspots.json`.

A hotspot is a pointer, not a finding: ports have ship positions, navigation warnings and GPS jamming simply because
they are ports. Open the layers and judge.

- Not shown in [Embed mode](embed.md) (no panel). Past days of the [Time slider](time-slider.md) have none: the list is
  of the latest data.
- The file holds only cell centres, layer and theme ids, counts and city names. No private individuals
  ([ADR 0008](../adr/0008-privacy.md)).
- The text is in all eight [UI languages](languages.md); city names stay as the gazetteer has them.

**Code:** `web/lib/hotspots.ts` (scoring, city name; `test/hotspots.test.ts`), `vite.config.ts` (`hotspotsOf`, writes
`data/hotspots.json` on build and serves it in development), `web/hotspots.ts` (list and flight),
`web/index.html`, `web/main.ts`, `web/i18n/*.ts` (`hotspots.*` texts).
