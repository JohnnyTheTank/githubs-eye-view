# Share links

**What:** the address bar always holds a link to what is on screen: the camera and the layers, in the hash
([ADR 0019](../adr/0019-selection-in-the-url-hash.md)). It changes with every move and every layer switched on or off,
so copying the URL shares the view. The share button in the [Toolbar](../GLOSSARY.md#toolbar) copies the same link,
turns into a check mark for two seconds and opens a small note under the toolbar that offers the code to
[embed](embed.md) the view.

| Hash part           | Opens                            |
| ------------------- | -------------------------------- |
| `view=zoom/lat/lon` | the camera                       |
| `lens=osint`        | the layers of a lens             |
| `theme=flights`     | every layer of a theme           |
| `layers=id1,id2`    | exactly these layers             |
| `layers=all`        | everything                       |
| `layers=none`       | an empty map                     |
| `new=1`             | [only what is new](whats-new.md) |
| `day=2026-12-01`    | [a past day](time-slider.md)     |
| `area=w,s,e,n`      | [one area](area-filter.md)       |

Example: `#view=5/38/139&layers=bear-sightings`. The shortest form is written: `layers=all` when everything with data
is on, `lens=…` when exactly a [Lens](../GLOSSARY.md#lens) is, `theme=…` when exactly one theme is, otherwise the list. In [What's new](whats-new.md), `new=1` alone stands for
every layer with something new, and `area=…` alone every layer with data in that area. Themes are `flights`, `ships`, `transit`, `space`,
`hazards`, `weather`, `wildlife`, `environment`, `energy`, `internet`, `economy`, `health`, `security` and `culture`.

- Older links with `?theme=…` or `?layers=…` in the query still open; the page moves the selection into the hash.
- Editing the hash by hand, or Back and Forward, switches the layers.
- Opening a shared link does not overwrite the visitor's remembered selection until they change the layers.
- Old source ids of a [Merged layer](../GLOSSARY.md#merged-layer) are mapped to the merged layer.
- A lens or theme that does not exist (a typo) names no selection: the page opens as without a link, with the remembered
  selection or the highlights.
- A lens link opens the lens as it is today, so layers added to it later show up in old links.

**Code:** `web/lib/selection.ts` (reading and writing the selection), `web/main.ts` (`initialLayers`,
`writeSelection`).

## GitHub button

The GitHub mark after the share button in the [Toolbar](../GLOSSARY.md#toolbar) opens the repository on GitHub, where
visitors can star it; its tooltip says so. GitHub does not allow other sites to set a star for the visitor.
