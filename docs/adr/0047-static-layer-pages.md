# 0047: One static page per layer, written at build time

- Status: Accepted
- Date: 2026-12-11

## Context

The map is one JavaScript app: a search engine, a link preview or a visitor without JavaScript sees an empty page, and
none of the hundreds of layers can be found or linked by name. [Share links](../features/sharing.md) open a layer, but
only after the app has run. The catalogue already holds what a page needs: description, theme, count, repositories,
licences and the [Upstream date](../GLOSSARY.md#upstream-date).

## Decision

The build writes a [Layer page](../GLOSSARY.md#layer-page) for every layer that has features, in `closeBundle` of the
data plugin in `vite.config.ts`, from the catalogue as `layers.json` holds it (counts after merging):

- **Where:** `dist/layer/<id>/index.html`, one shared `dist/layer/layer.css`, and `dist/sitemap.xml` with the map and every
  page. `web/public/robots.txt` allows everything and names the sitemap.
- **What:** title, description, theme, number of features, the newest upstream date (marked when unchanged for 30 days),
  the last collection day, each source repository with its link, licence, unit, count and upstream date, links to the
  [source catalogue](../sources.md) and [licence notes](../topics/licences-and-attribution.md), up to eight related layers
  of the same theme, and a link into the map: `../../#view=<zoom/lat/lon>&layers=<id>`. The camera is computed from the
  features the way "zoom to layer" does: the whole globe for a worldwide layer, otherwise framed, at most zoom 8.
- **Head:** canonical URL, Open Graph and Twitter tags, JSON-LD of type `Dataset`. The image is the shared
  `web/public/og.png` for now; a rendered preview per layer would add hundreds of files that change daily.
- **No JavaScript needed:** plain HTML and one stylesheet. A short inline script only picks the saved colour scheme
  ([ADR 0040](0040-colour-scheme.md)); without it, `prefers-color-scheme` decides. The stylesheet is generated from the
  two colour blocks of `web/style.css` and the built self-hosted fonts ([ADR 0021](0021-self-hosted-fonts.md)), so the
  pages follow the app's tokens by construction.
- **One pure function:** `web/lib/layer-page.ts` (`renderLayerPage`, `renderSitemap`, `layerView`) takes a catalogue entry and
  returns a string, with no DOM or file access, and is tested on hostile input. Every text that comes from a source
  goes through `esc`; repositories are linked only if they look like `owner/name`; the JSON-LD cannot close its script.
- **Privacy ([ADR 0008](0008-privacy.md)):** a page holds what the catalogue and the [Layer panel](../features/layer-panel.md)
  already show: names, descriptions and repositories of sources. It carries no feature, no coordinates of things and
  nothing from popups.
- **From the app:** the `i` section of a layer row ends with "Page for this layer ↗" in the visitor's language.
- English only: layer names and descriptions are English everywhere ([ADR 0041](0041-ui-languages.md)).

## Consequences

- About 300 pages of 5 kB today, 2.4 MB in all, and a 5.7 kB stylesheet: well inside the 1 GB of GitHub Pages
  ([ADR 0030](0030-popups-of-past-days.md)). The pages are outside `npm run size`, which measures `dist/assets` and the
  first-view data, so they cost visitors of the map nothing.
- A build without collected data (pull requests) writes only the sitemap, with the map itself.
- Pages are rewritten with every deploy, so counts and dates are as old as the last [Collection run](../GLOSSARY.md#collection-run).
  A layer that has no features today has no page; its address is a 404 until it has some.
- Search engines read `robots.txt` only at the root of a host. This site is a project page under
  `/githubs-eye-view/`, so that file is not honoured there; the sitemap is found by submitting it in the search
  consoles. A custom domain would make both work without a change.
- The development server does not serve the pages: the link in the panel needs a build.
