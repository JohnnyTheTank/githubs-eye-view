# 0041: The UI in eight languages, without a library

- Status: Accepted
- Date: 2026-12-11

## Context

Everything the globe said was English. The map shows data from all over the world (bears in Japan, prices in Brazil,
air raid alerts in Ukraine), and many of the people it could reach read another language first. There are about 120
texts in the interface, 14 theme names and 64 [Merged layers](../GLOSSARY.md#merged-layer). On top of those come 583
dataset names and descriptions that change with every round of sources.

## Decision

- The [UI language](../GLOSSARY.md#ui-language) is English, German, French, Spanish, Italian, Portuguese
  (Brazilian), Japanese or Chinese (simplified). A button in the [Toolbar](../GLOSSARY.md#toolbar) shows the code and
  opens the list.
  - The language comes from `?lang=` (for embeds), then the visitor's stored choice (`githubs-eye:lang`), then the
    first browser language we have, else English.
- **What is translated:** the interface, the tour, popups, dates and numbers (through `Intl`), and the names and
  descriptions of themes, merged layers and single-source layers.
- **What is not translated:** the fields inside popups, which come from upstream.
- **No library:** `web/lib/i18n.ts` has `t(key, params)` with `{name}` placeholders and the `Intl` formatters. No text
  needed plural forms, so there are none. Static markup carries `data-i18n`, `data-i18n-attr` and `data-i18n-html`
  (with `data-slot` children for links). A dependency is not needed for this little.
- **Catalogues:**
  - One file per language in `web/i18n/` for the UI, themes and merged layers. English (`en.ts`) is the source and defines
    the keys.
  - One JSON file per non-English language in `web/public/i18n/<lang>.json` for single-source layer names and
    descriptions, fetched on demand alongside the JS chunk so visitors download only their language and the JS bundle
    stays within its size budget.
  - A test checks that every catalogue has every key with the same placeholders, every theme, every merged layer and
    every standalone layer.
- **Switching** redraws the texts in place, without a reload. An open popup closes, because it was written in the
  language before.
- The [Place search](../GLOSSARY.md#place-search) keeps asking Photon in English ([ADR 0034](0034-place-search-through-photon.md)):
  English names find the most places.
- Social previews (`<title>`, Open Graph) stay English. Crawlers read the static HTML, not the script.

## Consequences

- A new text in the interface needs an entry in all eight catalogues, and so does a new theme or merged layer. The test
  fails until they exist. [Adding a source](../topics/adding-a-source.md) says so.
- The translations were written with Claude, and later rewritten to read idiomatically rather than word for word, with
  one form of address per language (German _du_). The rules are in [Languages](../features/languages.md). A native
  speaker should look over each one, Japanese and Chinese first.
- Japanese and Chinese fall back to the system's fonts: Space Grotesk has no glyphs for them, and bundling CJK fonts
  would multiply the page weight.
