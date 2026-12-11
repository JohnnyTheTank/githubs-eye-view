# Place search

**What:** "Find a place…" at the start of the [Toolbar](../GLOSSARY.md#toolbar), top right; on phones it spans the top.
Type a place, a street or a sight and pick it from the list; the [Globe](../GLOSSARY.md#globe) flies there.

- `/` jumps into the field from anywhere on the page, except while typing in another field. The key cap in the field
  shows it; touch screens don't show it.
- From three characters on, a moment after the last key. ↑/↓ choose, Enter takes the chosen or the first entry, Escape
  closes the list.
- The camera fits the place's extent, or goes as close as the kind of place suggests (country, town, street, building).
- On phones the panel closes after picking, so the map is visible.
- Picking takes the whole tap, so it never opens a popup on the map underneath; the keyboard closing afterwards does not
  stop the flight.
- The view ends up in the link like any other camera move ([Share links](sharing.md)); the search text does not.
- The crosshair button next to the field ("Only what's here") then shows everything the site has there ([Only what's here](area-filter.md)).
- Not shown in [Embed mode](embed.md).

**Data:** [Photon](https://photon.komoot.io) over OpenStreetMap, asked in English. What is typed goes to
photon.komoot.io ([ADR 0034](../adr/0034-place-search-through-photon.md)); the list credits Photon and OpenStreetMap.

**Code:** `web/place-search.ts` (field and list), `web/lib/places.ts` (request and answer).
