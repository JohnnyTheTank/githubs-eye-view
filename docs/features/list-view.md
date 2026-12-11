# List view

**What:** the list button in the [Toolbar](../GLOSSARY.md#toolbar) opens the [List view](../GLOSSARY.md#list-view): what is in
the visible part of the map, as a list that Tab, arrow keys and screen readers can use. The dots on the canvas cannot be
([ADR 0051](../adr/0051-list-view-and-keyboard-access.md)).

- **Content:** every layer that is on and has something in view, as a heading with "5 of 1,262", then its nearest
  things: title, label or value, distance to the centre of the map. "Show more" adds ten, up to fifty. Layers are ordered
  by their nearest thing, thirty at most.
- **Choosing a thing** flies there (it jumps with `prefers-reduced-motion`) and opens its [Popup](popups.md). On a phone
  the list closes first.
- **In view** means the same as the [Area filter](area-filter.md): the map without the part under the
  [Layer panel](layer-panel.md); lines and areas count when their extent reaches in. Below zoom 4 it means "within 8,000 km
  of the centre", and the list says so. [What's new](whats-new.md), an area and a [past day](time-slider.md) apply to it as
  they do to the dots.
- **Titles** are fetched from the [Detail chunks](../GLOSSARY.md#detail-chunk) only for rows that scroll into sight.
- **Updates** 250 ms after the map stops moving, and when layers change. The summary ("Things in view: 1,465 · Layers: 12")
  is announced through a polite live region.
- Not in the link, not remembered, not in [Embed mode](embed.md).

## Keyboard

| Key                                             | Does                                                         |
| ----------------------------------------------- | ------------------------------------------------------------ |
| Tab / Shift+Tab                                 | Through the toolbar, the list, the panel; the map canvas too |
| Enter / Space on a row                          | Fly there, open the popup (focus moves into it)              |
| ↑ / ↓ in the list                               | Previous or next row, "Show more" and "Close"                |
| Escape in the popup                             | Close it; focus goes back to the row (or the button)         |
| Escape in the list                              | Close the list (a popup from it first); focus to the button  |
| Escape in the place search or the language list | Close that list only                                         |
| `/`                                             | Jump to the place search                                     |

The map canvas takes the usual MapLibre keys (arrows pan, `+` and `-` zoom, Shift+arrows rotate) when focused.

## Other accessibility work in the same change

Found with Lighthouse and by hand, both colour schemes, WCAG 2.1 AA unless noted:

| Problem                                                                                          | Fix                                                                           |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Light scheme: accent text on the panel had 4.3:1 (links, pressed buttons 3.8:1) (1.4.3)          | Accent darkened to `#076b94` (5.7:1, pressed buttons 4.9:1); the 404 page too |
| Focus was a 1 px border and a faint ring (1.4.11, 2.4.7)                                         | One 2 px accent outline for every focusable thing                             |
| Popup took focus on its first button, which was replaced when the details arrived (2.4.3)        | The popup is a named dialog and takes focus itself; paging keeps focus        |
| Popup did not close with Escape and lost the focus's place (2.1.1, 2.4.3)                        | Escape closes; focus returns to what opened it                                |
| MapLibre's zoom, north, globe buttons, the map and the popup's close button were English (3.1.2) | Named in the UI language (`web/map-labels.ts`)                                |
| The language button said "Language" while showing "EN" (2.5.3)                                   | Its name is "Language: EN"                                                    |
| The chips' remove buttons were 18 x 20 px (2.5.8, 2.2)                                           | At least 24 x 24 px                                                           |
| `role="toolbar"` promised arrow-key navigation that was never there                              | A `nav` landmark named "Map tools"; plain Tab order                           |
| No landmark for the map                                                                          | `main`, named "Map"                                                           |
| The "n×" merged-layer badge was drawn at 60 % opacity (1.4.3)                                    | Full colour, `--muted`                                                        |
| Pulse animation and transitions ignored `prefers-reduced-motion` (2.3.3)                         | Switched off for those visitors                                               |

Not done: the globe button's name is set after MapLibre's own title on each click, so a screen reader may briefly hear
the English one; the tour card does not trap focus (it is not modal); text in popups comes from upstream and is
read as written.

**Code:** `web/lib/list-items.ts` (what is in view, distance), `web/list-view.ts` (the list), `web/popup.ts` (focus and
Escape), `web/map-labels.ts`, `web/style.css` (focus, list, reduced motion), `web/index.html`.
