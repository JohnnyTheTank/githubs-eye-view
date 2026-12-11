# Popups

**Hover** (mouse only): a small label with the layer name, and "+n" when several things lie under the pointer. It needs no
download.

**Click:** a popup with

- the layer name in its colour, and for a [Merged layer](../GLOSSARY.md#merged-layer) the name of the source,
- the feature `title`, the `label` or `value` with its unit, and how long ago it was observed (`time`),
- up to 10 `extra` fields that have a value, as a table ([Feature properties](../GLOSSARY.md#feature-properties)),
- links to the item's details (`url`, only http/https) and to the source repository,
- "‹ n of m here ›" to page through overlapping things.

On a [past day](time-slider.md) the popup shows name, value, date and repository only.

The text arrives from a [Detail chunk](../GLOSSARY.md#detail-chunk) on the first click. All of it is HTML-escaped because it
comes from third-party data.

**Keyboard and screen readers:** the popup is a dialog named by its layer. It takes focus when it opens, whether from
a click or from the [List view](list-view.md); the pager keeps focus; Escape closes it and focus goes back to what
opened it.

**Code:** `web/popup.ts`.
