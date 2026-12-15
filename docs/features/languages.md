# Languages

**What:** the interface in English, Deutsch, Français, Español, Italiano, Português, 日本語 and 中文
([UI language](../GLOSSARY.md#ui-language), [ADR 0041](../adr/0041-ui-languages.md)).

- The language button in the [Toolbar](../GLOSSARY.md#toolbar) shows the current code ("EN") and opens a list of the
  languages in their own names. The list works with the keyboard: arrows, Home and End, Enter, Escape.
- **First visit:** the first of the browser's languages that the site has, else English.
- The choice is remembered in this browser (`localStorage`, `githubs-eye:lang`).
- In an [Embed](embed.md), `?lang=de` (or another code) fixes the language. "Copy embed code" adds it when the visitor
  chose one.
- **Translated:**
  - buttons, labels and tooltips
  - the [Layer panel](layer-panel.md) and popups
  - the [Guided tour](tour.md)
  - the names of themes, [Merged layers](../GLOSSARY.md#merged-layer) and single-source layers, with their descriptions
  - relative times ("vor 3 Tagen"), dates and numbers, through `Intl`. English uses British formats ("3 Dec").
- **Not translated:**
  - the fields inside popups, which come from upstream
  - the place search, which asks Photon in English ([ADR 0034](../adr/0034-place-search-through-photon.md))
  - the page title and social previews
- Searching the layers matches the English texts and the translated ones.
- Switching redraws every text in place. An open popup closes.
- Japanese and Chinese use the system's fonts.

**Translating:** write what a native speaker would write for this screen, not a word-for-word copy of the English.

- Keep the meaning, not the wording: reorder, shorten, and use the terms the language's own apps use for the same
  feature ("In diesem Gebiet suchen", "Cerca in questa zona").
- Buttons, chips and badges stay short.
- One form of address per language: German _du_, French _vous_, Spanish _tú_, Italian _tu_, Portuguese _você_;
  Japanese and Chinese use the neutral register of their apps.
- `{ago}` is a relative time ("vor 3 Tagen") or, after 60 days, a date. Write it as a label ("Datenstand: {ago}"),
  which reads well with both.
- Keep every `{placeholder}`, and names and acronyms such as OSINT, AIS, NOTAM, GitHub.

**Adding a language:**

1. Copy `web/i18n/de.ts` to `web/i18n/<code>.ts` and translate it as above.
2. Add the code with its own name to `LANGUAGES` and its locale to `LOCALES` in `web/lib/i18n.ts`.
3. Add the loader to `web/language.ts`.

`npm test` checks that every catalogue has every key, the same `{placeholders}`, every theme and every merged layer.

**Code:**

- `web/lib/i18n.ts`: `t()`, the language choice and the formats.
- `web/language.ts`: loading, the static markup, the button.
- `web/i18n/*.ts`: UI, theme and merged-layer catalogues.
- `web/public/i18n/*.json`: standalone layer translations, fetched on demand when a non-English language is active.
