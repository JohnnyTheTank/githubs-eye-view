# Layer panel

**What:** the sidebar of the [Globe](../GLOSSARY.md#globe), see [Layer panel](../GLOSSARY.md#layer-panel).

- Header with the number of repositories and the time of the last [Collection run](../GLOSSARY.md#collection-run).
- **Search** over all layers (name, description, repository, unit, theme; all words must match). "Show all" puts exactly
  the results that have data on the map; without any such result it is not offered.
- **Find a thing:** the button above the field switches the search to the titles of all features ([Find a thing](feature-search.md)).
- **Presets**, the first row: "Highlights" ([Featured layers](../GLOSSARY.md#featured-layers)), "OSINT" (the OSINT
  [Lens](../GLOSSARY.md#lens)) and "Everything". A preset is shown pressed while the map holds exactly its layers,
  unfiltered.
- **Second row:** "What's new" ([only what is new since yesterday](whats-new.md); rows show how much as "+N"; hidden
  when nothing is new), "Hotspots" and "Surprise me".
- **Unusual today:** the row above the themes, closed at the start, with the layers that stand out from the past days
  ([Unusual today](unusual-today.md)); it unfolds and has "Show" like a theme, and is hidden without such layers.
- Sharing, the place search and "Only what's here" are in the [Toolbar](../GLOSSARY.md#toolbar), top right.
- **Only what's here:** while the [Area filter](../GLOSSARY.md#area-filter) is on, a note says so and offers "Show all"
  ([Only what's here](area-filter.md)).
- **Surprise me:** switches on a random layer, flies to one of its things and opens the popup. The layer goes again with
  the next surprise, so the visitor's own selection stays as it was.
- **On the map:** the status line counts layers and things; with anything on, "Clear" at its end takes every layer off.
  Under it, one chip per layer that is on, in its colour. Click the name to zoom to it, × to remove it. Above 40
  layers only the totals are shown. Removing a chip with the keyboard leaves the focus on the next chip. The chips take
  the height the theme list leaves free; only in a short panel do they scroll on their own, keeping at least four rows.
  On phones they stand in one row that scrolls sideways, so the themes keep the room below.
- **Themes** ([ADR 0016](../adr/0016-themes-in-the-layer-panel.md)): "Show" replaces the map's layers with the theme;
  once every layer of the theme is on, the button reads "Hide" and takes just that theme off. Clicking the name
  unfolds its layers.
- Each layer: checkbox (the coloured dot), name, "n×" for a [Merged layer](../GLOSSARY.md#merged-layer), feature count
  (on a past day, in What's new and in the Area filter: what the map shows), badges `loading`, `stale` and `no data`, the
  frame icon to zoom to it, and the `i` icon for description, repository, unit, licence, the [Upstream date](../GLOSSARY.md#upstream-date) and a link to the layer's [page](layer-pages.md). A layer is
  badged `stale` when all its sources are [Stale](../GLOSSARY.md#stale).
- Under `i`, a layer that is on the map shows its size key: the value behind the smallest and the largest dot (areas:
  faintest and strongest). Sizes cover the [Normalised value](../GLOSSARY.md#normalised-value) range, so `≤` and `≥`
  mark outliers beyond it. A [Merged layer](../GLOSSARY.md#merged-layer) lists one span per dataset. Heat layers have no
  key.
- A hidden panel (on phones, at the start) cannot be reached with Tab and is not read out by screen readers.
- The footer is one line, "About and legal", closed at the start (a native `<details>`: it opens with a click, Enter or Space).
  Open, it shows the notice (non-commercial, upstream data, basemap credits) and the links to the source code, to "Report or
  remove data" (the issue templates on GitHub) and to the Atom feed. The map credits stay visible on the map itself.
- The selection is remembered in `localStorage` and kept in the URL hash ([Share links](sharing.md)).
- The panel is almost opaque, so that its text stays readable over dense layers.
- In a window too short for the whole panel, the panel scrolls as a whole; the page itself never scrolls. Otherwise only
  the theme list scrolls, however many themes are unfolded: the panel never shows a second scrollbar.
- **Width** ([ADR 0042](../adr/0042-resizable-panel.md)): drag the panel's right edge (a thin line shows on hover) to
  make it wider or narrower, from 320 to 600 px; the panel always leaves 500 px of the window to the map and the
  toolbar, and never gets narrower than the default 360 px because of the window. With the edge focused, the arrow keys
  change it by 20 px (60 with Shift), Home and End go to the limits, and a double click goes back to 360 px. The width
  is remembered in `localStorage`; the globe's centre, the time slider and the tour card move with the edge.
- On phones the panel is a sheet over the lower part of the screen and starts closed.
- The panel can be closed; the "Layers" button that opens it again shows how many layers are on the map, e.g.
  "17 / 300 Layers". On phones it sits in the bottom left corner, as far from the edges as the map controls on the
  right; while the map credits are open across the bottom, it (and the time slider) moves up above them.

**Code:** `web/panel.ts`, `web/index.html`, `web/style.css`; buttons and fields follow the
[UI system](../topics/ui-system.md).
