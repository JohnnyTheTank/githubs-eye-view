# Layer panel

**What:** the sidebar of the [Globe](../GLOSSARY.md#globe), see [Layer panel](../GLOSSARY.md#layer-panel).

- Header with the number of repositories and the time of the last [Collection run](../GLOSSARY.md#collection-run).
- **Search** filters layers by name, description, repository and unit (all words must match).
- **Presets:** "Highlights" ([Featured layers](../GLOSSARY.md#featured-layers)), "All", "None"; "Spin" toggles
  [Idle spin](idle-spin.md).
- One section per [Category](../GLOSSARY.md#category) with a counter and "show all / hide all"; click the heading to collapse it.
- Each layer: a coloured dot (filled when on), name, feature count, badges for `loading`, `stale` and `no data`, and an
  "about" disclosure with description, repository link, unit, licence and data age.
- The selection is remembered in `localStorage`.
- On narrow screens the panel starts hidden behind a "Layers" button.

**Code:** `web/main.ts` (`renderList`, `itemHtml`), `web/index.html`.
