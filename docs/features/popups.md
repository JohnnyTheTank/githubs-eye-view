# Popups

**Hover** (mouse only): a small label with the layer name, and "+n" when several things lie under the pointer. It needs no
download.

**Click:** a popup with

- the layer name in its colour, and for a [Merged layer](../GLOSSARY.md#merged-layer) the name of the source,
- the feature `title`, the `label` or `value` with its unit, and how long ago it was observed (`time`),
- a small line of the value over the last days, when the feature has a [Series](../GLOSSARY.md#series): "Last 14 days"
  with the lowest and the highest value ([ADR 0043](../adr/0043-series-per-feature.md)),
- for a camera with a [Live image](../GLOSSARY.md#live-image), the button "Load live picture" and the host it comes from,
- up to 10 `extra` fields that have a value, as a table ([Feature properties](../GLOSSARY.md#feature-properties)),
- links to the item's details (`url`, only http/https) and to the source repository,
- "‹ n of m here ›" to page through overlapping things.

On a [past day](time-slider.md) the popup shows name, value, date and repository only, and no line.

The text arrives from a [Detail chunk](../GLOSSARY.md#detail-chunk) on the first click. All of it is HTML-escaped because it
comes from third-party data.

The line comes from `data/series/` and appears after the details: the popup does not wait for it. It needs past days on
the site ([Data archive](archive.md)); until the first one is there, no popup shows a line.

**Live picture:** nothing is asked of the camera's operator until the button is clicked. Then the browser fetches the
picture straight from the named host, without a referrer; the host sees the visitor's IP address, as with any visit. If
the picture does not arrive, a sentence says so. To see a newer one, open the popup again. Cameras that have no still
picture at a fixed https address, such as YouTube streams, have only the "Details" link. Past days have no button
([ADR 0055](../adr/0055-live-images-on-request.md)).

**Keyboard and screen readers:** the popup is a dialog named by its layer. It takes focus when it opens, whether from
a click or from the [List view](list-view.md); the pager keeps focus; Escape closes it and focus goes back to what
opened it. After "Load live picture" the focus moves to the popup, because the button is gone.

**Code:** `web/popup.ts` (`seriesOf`, `trendHtml`, `loadLive`), `web/lib/series.ts`, `vite.config.ts` (`writeSeries`).
