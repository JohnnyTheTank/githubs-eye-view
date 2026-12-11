# Share links

**What:** "Share" copies a link that opens the map with the same layers and camera.

| Link                 | Opens                  |
| -------------------- | ---------------------- |
| `?theme=flights`     | every layer of a theme |
| `?layers=id1,id2`    | exactly these layers   |
| `?layers=all`        | everything             |
| `#view=zoom/lat/lon` | the camera             |

Themes are `flights`, `ships`, `transit`, `space`, `hazards`, `weather`, `wildlife`, `environment`, `energy`, `internet`,
`economy`, `health`, `security` and `culture`. Opening a shared link does not overwrite the visitor's remembered selection.

**Code:** `web/main.ts` (`initialLayers`, `shareUrl`).

## Star button

A link in the top right corner opens the repository on GitHub, where visitors can star it. GitHub does not allow other
sites to set a star for the visitor.
