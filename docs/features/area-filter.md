# Only what's here

**What:** "Only what's here", the crosshair button in the [Toolbar](../GLOSSARY.md#toolbar), shows everything the site has in the part of the map on screen,
and nothing else: the [Area filter](../GLOSSARY.md#area-filter) ([ADR 0037](../adr/0037-area-filter.md)). Search for
Dachau, press the button, and every layer with something around Dachau is on, cut down to it.

- The area is what the visitor sees: the map without the part under the [Layer panel](layer-panel.md).
- Every layer with data is loaded; layers with nothing in the area go again before they are drawn. The first press
  loads as much as "Everything", a press after that mostly asks the browser cache.
- Points count when they lie inside, lines and areas when their extent reaches in; those are drawn whole.
- Only below zoom 4 the button is greyed out: further out, the visible part of the globe is no rectangle.
- While idle the button is an icon with a tooltip; pressed, it is tinted. The area stays fixed: after the map moves, the
  button widens to read "Search this area" and filters again by the new view. On phones it stays an icon, so the
  place search keeps its room: the crosshair turns into a refresh arrow on a tint, and the words are its name.
- The button again, unmoved, or "Show all" in the panel brings back the layers that were on before the first press.
- Switching single layers on keeps the filter: they show only what is in the area, if anything.
- "Highlights", "Everything", "Clear", a [Lens](../GLOSSARY.md#lens), a theme's "Show", "Show" of [Unusual today](unusual-today.md), [What's new](whats-new.md), "Surprise me" and the
  [Guided tour](tour.md) end the filter. The [Time slider](time-slider.md) keeps it.
- Counts in the panel are those of the area.
- The link says `area=west,south,east,north` ([Share links](sharing.md)); `#area=…` alone opens everything in that
  area. A link opens with the button pressed, also on a screen of another shape.
- The view is not remembered as the visitor's selection.
- Not shown in [Embed mode](embed.md).

**Code:** `web/lib/area.ts` (what lies in an area, the URL part), `web/here.ts` (button and visible area),
`web/layers.ts` (`setArea`, filter), `web/panel.ts` (note and counts), `web/main.ts` (link).
