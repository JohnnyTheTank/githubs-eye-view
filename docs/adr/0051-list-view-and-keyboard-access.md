# 0051: A list of what is in view, and the map for keyboards and screen readers

- Status: Accepted
- Date: 2026-12-11

## Context

Everything the globe shows is drawn on one `<canvas>`. A dot there cannot be reached with Tab, has no name for a screen
reader and answers only to a pointer. A visitor without a mouse could use the [Layer panel](../GLOSSARY.md#layer-panel)
and the [Toolbar](../GLOSSARY.md#toolbar), but could never read what the map holds or open a
[Popup](../features/popups.md). An audit of the page also found smaller WCAG 2.1 AA problems (listed in
[List view](../features/list-view.md)).

## Decision

- **A [List view](../GLOSSARY.md#list-view):** a button in the toolbar opens a list of what is in the visible part of the
  map, for the layers on. It is built from the same [Map file](../GLOSSARY.md#map-file) the layer was drawn from, so it
  needs no second download and agrees with the dots, the [Area filter](../GLOSSARY.md#area-filter) and
  [What's new](../features/whats-new.md).
  - Grouped by layer; the layers are ordered by their nearest item, the items by distance to the centre of the map.
    Five per layer, "Show more" adds ten, fifty at most; thirty layers at most. More would be a wall of text; the
    visitor is told to zoom in or switch layers off.
  - Titles come from the [Detail chunks](../GLOSSARY.md#detail-chunk), and only for the rows that scroll into sight
    (`IntersectionObserver`): a chunk holds 250 features, and a list of a hundred rows must not download a hundred of
    them. Chunks are cached and shared with the popups.
  - An item is one button: it flies there and opens the popup, as a click on the dot does.
  - Below zoom 4 the visible part of the globe is no rectangle ([ADR 0037](0037-area-filter.md)): the list then shows
    what lies within 8,000 km of the centre and says so.
  - It follows the map 250 ms after it has stopped, and any change of layers. The summary is read out through a polite
    live region.
- **Not in the URL, not remembered.** It is a way of reading the map, not a view of it ([ADR 0019](0019-selection-in-the-url-hash.md)).
  It is not offered in [Embed mode](../features/embed.md), which has no toolbar.
- **Focus is managed:** opening the list moves focus to it, Escape or "Close" gives it back to the toolbar button. A
  popup takes focus when it opens (a dialog named by its layer), Escape closes it, and focus returns to what opened it, in
  the list the row. Paging in a popup keeps focus on the pager.
- **No library, no second set of data,** and no change to what the map draws.
- **Motion:** MapLibre already jumps instead of flying for visitors with `prefers-reduced-motion`; the page's own CSS
  animation and transitions are switched off for them too.
- **Focus rings:** one 2 px accent outline on `:focus-visible` for everything, next to the look a control has of its own
  (the faint ring was not enough on its own, WCAG 1.4.11).
- **Names in the UI language:** MapLibre's buttons (zoom, north, globe), the map and the popup's close button were
  English in every language. They are renamed after each change of language (`web/map-labels.ts`).

## Consequences

- Eighteen new texts in all eight [UI languages](../GLOSSARY.md#ui-language) ([ADR 0041](0041-ui-languages.md)).
- The list reads every feature of every layer on when it updates: with hundreds of layers on, that is a few tens of
  milliseconds per update, which is why it waits for the map to settle and only runs while it is open.
- The toolbar gets a seventh control; on phones the place search loses a little width.
- Lines and areas are listed by the vertex nearest to the centre, which may lie outside the view; the popup opens there.
- The light colour scheme's accent had to be darkened (`#0a7fae` to `#076b94`): as text on the panel it had 4.3:1.
