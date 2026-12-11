# Embed mode

**What:** `?embed=1` shows the bare map for an iframe on another page ([Embed mode](../GLOSSARY.md#embed-mode)).

```html
<iframe src="https://johnnythetank.github.io/githubs-eye-view/?embed=1#view=5/38/139&layers=bear-sightings"
  width="100%" height="500" style="border:0" loading="lazy" title="GitHub's Eye View"></iframe>
```

- Share offers "Copy embed code" with this snippet for the current view.
- The panel and the [Toolbar](../GLOSSARY.md#toolbar) (place search, area filter, share, GitHub) are hidden; popups work. A link in the corner opens the same view in a full page.
- Plain scrolling scrolls the surrounding page (zoom with Ctrl or two fingers).
- `&scheme=light` or `&scheme=dark` fixes the [Colour scheme](colour-scheme.md), `&lang=de` (or another code) the
  [UI language](languages.md); without them the embed follows the visitor's system and browser. "Copy embed code"
  adds both when the visitor chose them in the toolbar.
- Without layers in the address it shows the [Featured layers](../GLOSSARY.md#featured-layers). The visitor's remembered
  selection is neither read nor changed.

**Code:** `web/lib/embed.ts`, `web/share.ts`, `web/main.ts`.
