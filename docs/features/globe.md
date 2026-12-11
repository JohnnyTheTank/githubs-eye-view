# Globe

**What:** the web app (`web/`): a MapLibre GL map in globe projection on the OpenFreeMap dark basemap with an atmosphere
([ADR 0003](../adr/0003-maplibre-globe-and-openfreemap.md)), painted dark or light by the
[Colour scheme](colour-scheme.md).

**Rendering per [Style](../GLOSSARY.md#style)**

- `point`: a blurred halo and a solid core. Size grows with zoom and with the [Normalised value](../GLOSSARY.md#normalised-value).
  Layers with more than 1 500 points use smaller, fainter dots.
- `heat`: heatmap in the layer colour, fading to white at the densest spots (to near-black on the light globe).
- `line`: rounded lines in the layer colour (LineStrings in any layer are drawn this way).
- `fill`: translucent polygons with an outline; opacity grows with the value.

**Details**

- The basemap is recoloured (`web/basemap.ts`): land lighter than the ocean, brighter country borders. The original
  dark style draws both nearly black. Non-place labels are hidden so the data stands out; place names are light
  blue-grey with a dark outline and slightly enlarged, so they stay readable on the lighter land. The light scheme
  paints the same style with a pale palette: white land, light blue ocean, dark labels with a white outline.
- The camera is kept in the URL (`#view=zoom/lat/lon`), so links reproduce the view.
- Map padding keeps the globe centred in the space next to the [Layer panel](layer-panel.md).
- Layers load lazily from compact map files ([ADR 0012](../adr/0012-lazy-layer-loading.md),
  [ADR 0015](../adr/0015-compact-map-files.md)); a bar at the top shows progress. See [Performance](../topics/performance.md).
- Above 60 layers the halos are hidden.

**Phones:** buttons are tall enough for a finger, the panel is a sheet at the bottom, and the footer is one line that opens on a tap
(notice, source code, report or remove data).

**Code:** `web/layers.ts` (drawing), `web/main.ts` (map), `web/lib/mapdata.ts` (format).

**Lines:** layers with many lines (route networks) are drawn thinner and more transparent so that points stay visible.
