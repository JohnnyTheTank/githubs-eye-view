# Place search

**What:** "Find a place…" under the star button, top right; on phones top left, next to it. Type a place, a street or a sight and pick it from the list;
the [Globe](../GLOSSARY.md#globe) flies there and stops [spinning](idle-spin.md).

- From three characters on, a moment after the last key. ↑/↓ choose, Enter takes the chosen or the first entry, Escape
  closes the list.
- The camera fits the place's extent, or goes as close as the kind of place suggests (country, town, street, building).
- On phones the panel closes after picking, so the map is visible.
- The view ends up in the link like any other camera move ([Share links](sharing.md)); the search text does not.
- "◎ Only what's here" under the field then shows everything the site has there ([Only what's here](area-filter.md)).
- Not shown in [Embed mode](embed.md).

**Data:** [Photon](https://photon.komoot.io) over OpenStreetMap, asked in English. What is typed goes to
photon.komoot.io ([ADR 0034](../adr/0034-place-search-through-photon.md)); the list credits Photon and OpenStreetMap.

**Code:** `web/place-search.ts` (field and list), `web/lib/places.ts` (request and answer).
