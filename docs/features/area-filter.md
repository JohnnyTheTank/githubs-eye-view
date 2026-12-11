# Only what's here

**What:** "◎ Only what's here" under "Find a place…" shows everything the site has in the part of the map on screen,
and nothing else: the [Area filter](../GLOSSARY.md#area-filter) ([ADR 0037](../adr/0037-area-filter.md)). Search for
Dachau, press the button, and every layer with something around Dachau is on, cut down to it.

- The area is what the visitor sees: the map without the part under the [Layer panel](layer-panel.md).
- Every layer with data is loaded; layers with nothing in the area go again before they are drawn. The first press
  loads as much as "Everything", a press after that mostly asks the browser cache.
- Points count when they lie inside, lines and areas when their extent reaches in; those are drawn whole.
- Only below zoom 4 the button is greyed out: further out, the visible part of the globe is no rectangle.
- The area stays fixed. After the map moves the button reads "↻ Search this area" and filters again by the new view.
- The button again, unmoved, or "Show all" in the panel brings back the layers that were on before the first press.
- Switching single layers on keeps the filter: they show only what is in the area, if anything.
- "Highlights", "Everything", "Clear", a [Lens](../GLOSSARY.md#lens), a theme's "Show", [What's new](whats-new.md), "Surprise me" and the
  [Guided tour](tour.md) end the filter. The [Time slider](time-slider.md) keeps it.
- Counts in the panel are those of the area.
- The link says `area=west,south,east,north` ([Share links](sharing.md)); `#area=…` alone opens everything in that
  area. A link opens with the button pressed, also on a screen of another shape.
- The view is not remembered as the visitor's selection.
- On phones the button sits under the place search. Not shown in [Embed mode](embed.md).

**Code:** `web/lib/area.ts` (what lies in an area, the URL part), `web/here.ts` (button and visible area),
`web/layers.ts` (`setArea`, filter), `web/panel.ts` (note and counts), `web/main.ts` (link).
