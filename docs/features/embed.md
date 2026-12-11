# Embed mode

**What:** `?embed=1` shows the bare map for an iframe on another page ([Embed mode](../GLOSSARY.md#embed-mode)).

```html
<iframe src="https://johnnythetank.github.io/githubs-eye-view/?embed=1#view=5/38/139&layers=bear-sightings"
  width="100%" height="500" style="border:0" loading="lazy" title="GitHub's Eye View"></iframe>
```

- "Share" offers "Copy embed code" with this snippet for the current view.
- The panel, the star button and the [Place search](place-search.md) are hidden; popups work. A link in the corner opens the same view in a full page.
- The globe does not spin, and plain scrolling scrolls the surrounding page (zoom with Ctrl or two fingers).
- Without layers in the address it shows the [Featured layers](../GLOSSARY.md#featured-layers). The visitor's remembered
  selection is neither read nor changed.

**Code:** `web/lib/embed.ts`, `web/share.ts`, `web/main.ts`.
