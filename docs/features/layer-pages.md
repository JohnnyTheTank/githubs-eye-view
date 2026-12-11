# Layer pages

**What:** every [Layer](../GLOSSARY.md#layer) with data has its own plain page, `layer/<id>/` on the site, for search
engines, link previews and visitors without JavaScript ([ADR 0047](../adr/0047-static-layer-pages.md)). Example:
`https://johnnythetank.github.io/githubs-eye-view/layer/bear-sightings/`.

A page shows:

- the layer's name, description and [Theme](../GLOSSARY.md#theme);
- how many features are on the map, when the data last changed upstream (the newest
  [Upstream date](../GLOSSARY.md#upstream-date) of its sources, with a note after 30 days) and the day of the last
  [Collection run](../GLOSSARY.md#collection-run);
- **Open this layer on the map**: `#view=zoom/lat/lon&layers=<id>`, a [Share link](sharing.md) that switches the layer on
  and frames it (the whole globe for a worldwide layer);
- every source repository, with a link to GitHub, licence, unit, number of features and upstream date, and for a
  [Merged layer](../GLOSSARY.md#merged-layer) all of them;
- links to the [source catalogue](../sources.md) and the [licence notes](../topics/licences-and-attribution.md);
- up to eight other layers of the same theme.

The head carries the canonical address, Open Graph and Twitter tags with the shared `og.png`, and JSON-LD of type
`Dataset`. The page uses the site's colour tokens and fonts; it follows the saved or system
[Colour scheme](colour-scheme.md), `?scheme=light` or `?scheme=dark` included, and is English only.

- `sitemap.xml` lists the map and every page, with the last upstream day as `lastmod`; `robots.txt` names it. Search
  engines read `robots.txt` only at a host's root, so on the project page the sitemap has to be submitted to them.
- A layer without features has no page. The pages are rewritten with every deploy.
- In the [Layer panel](layer-panel.md), the `i` section of a layer ends with "Page for this layer ↗" (not on the
  development server, which does not build the pages).
- Pages hold no features and nothing from popups, only what the catalogue shows ([ADR 0008](../adr/0008-privacy.md)).

**Code:** `web/lib/layer-page.ts` (pure: `renderLayerPage`, `renderSitemap`, `layerView`, `layerStyles`), written by
`writeLayerPages` in `vite.config.ts`; tests in `test/layer-page.test.ts`.
