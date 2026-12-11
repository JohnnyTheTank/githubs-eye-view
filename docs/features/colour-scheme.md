# Colour scheme

**What:** the [Globe](globe.md) in light or dark ([Colour scheme](../GLOSSARY.md#colour-scheme),
[ADR 0040](../adr/0040-colour-scheme.md)).

- The last button in the [Toolbar](../GLOSSARY.md#toolbar) cycles **automatic → light → dark**. Its icon shows the
  choice: a half-filled circle, a sun or a moon. Its tooltip says it in words.
- Automatic follows the system (`prefers-color-scheme`) and switches with it while the page is open.
- The choice is remembered in this browser (`localStorage`, `githubs-eye:scheme`). Automatic removes the entry.
- Switching repaints in place: the basemap, the sky, every layer on the map, the panel and the controls. Layers, camera
  and popups stay.
- In an [Embed](embed.md), `?scheme=light` or `?scheme=dark` fixes the scheme. "Copy embed code" adds it when the
  visitor chose one.

**Light globe:**

- White land, a light blue ocean, grey-blue borders, dark place names with a white outline, and a pale sky.
- Roads, railways and buildings, which the dark style draws near-black, turn light grey.
- Layer colours keep their hue but are darkened to an HSL lightness of at most 0.46, so pale and neon colours stay
  visible.
- Heatmaps peak in near-black instead of white, and dots have a white outline instead of a dark one.

**No flash:** a short inline script in `index.html` sets `data-scheme` on `<html>` before anything is drawn, so a light
page never starts dark.

**Code:**

- `web/lib/scheme.ts`: choice and order of precedence, tested.
- `web/scheme.ts`: the button and the system listener.
- `web/basemap.ts`: the palettes.
- `web/lib/colour.ts`: layer colours.
- `web/layers.ts`: `recolour()`.
- `web/style.css`: tokens ([UI system](../topics/ui-system.md)).
