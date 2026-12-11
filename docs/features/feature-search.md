# Find a thing

**What:** the second search mode of the [Layer panel](../GLOSSARY.md#layer-panel). Type the name of a ship, an airport, a
station or a town and pick it from the list: its layer goes on the map, the [Globe](../GLOSSARY.md#globe) flies there and
the [Popup](popups.md) opens. See [Find a thing](../GLOSSARY.md#find-a-thing); the decisions are in
[ADR 0046](../adr/0046-feature-search.md).

- **Switching:** the two buttons above the search field, "Layers" (the default) and "Find a thing". In this mode the field
  searches things and the layer list and the chips of the layers on the map make room for the results. Nothing is
  downloaded before the mode is opened.
- **Typing:** from two letters on, 180 ms after the last key. ↑/↓ choose, Enter takes the chosen or the first result,
  Escape clears the text; clicking or tapping picks as well. Two letters of a crowded start such as "ca" ask for a third.
- **Matching:** case, accents and punctuation do not matter. Every word of the query must start a word of the title
  ("port rot" finds "Port of Rotterdam"); a word inside a word counts too, but ranks last. Words that most titles of a
  layer share ("sighting", "sidewalk") are not searchable: use the layer search for those.
- **Order:** the whole title, titles that start with the query, word starts, the rest; shorter titles first. At most 30
  results, a layer's share of them limited to 8 while others have matches. The line above the list says how many were
  found, or "Showing 30 of N".
- **Results:** title, layer name and the layer's colour. The layer's name and colour follow the language and the
  [Colour scheme](colour-scheme.md); the titles are the sources' own and are not translated.
- **Picking:** switches the layer on and ends the filters that could hide the thing: a past day, "What's new" and
  "Only what's here". On phones the panel closes, so the map is visible.
- **Latest data only:** [Past days](time-slider.md) are not searched.
- Titles only, nothing about people beyond what the [privacy rule](../adr/0008-privacy.md) already allows on the map.
- [Agent tools](agent-tools.md): `search_things` does the same for agents.
- Not shown differently in [Embed mode](embed.md): the panel is not there.

**Data:** `data/search/index.json` (`n`, the number of titles; `split`, the two-letter keys that are split by a third
letter) and `data/search/<0-511>.json`, each `{ layerId: [[featureIndex, title], …] }`: the titles of every word-start
key that hashes to the file. Written by the build (`vite.config.ts`), served from the `data/` directory in development.
Size on 2026-12-11: 199 000 titles, 513 files, 22 MB (8 MB compressed), a query fetches 13 kB (at most 83 kB).

**Code:** `web/lib/search.ts` (folding, index building, ranking; shared by the build and the page),
`web/find-thing.ts` (loading, the field and the list), `spotOf` in `web/lib/mapdata.ts` (where a feature is),
`test/search.test.ts`. The list is a `role="listbox"` that the field controls (`role="combobox"`,
`aria-activedescendant`); the status line is a polite live region.
