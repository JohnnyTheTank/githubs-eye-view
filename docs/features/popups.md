# Popups

**What:** clicking a dot, line or area opens a popup with:

- the layer name in its colour,
- the feature `title`, the `label` or `value` with its unit, and how long ago it was observed (`time`),
- up to 10 `extra` fields as a table ([Feature properties](../GLOSSARY.md#feature-properties)),
- links to the item's details (`url`, only http/https) and to the source repository.

All text is HTML-escaped because it comes from third-party data. Clicking stops the [Idle spin](idle-spin.md).

**Code:** `web/main.ts` (`popupHtml`).
