# Agent tools

**What:** AI agents in the browser can work the map through [WebMCP](../GLOSSARY.md#webmcp): the page offers
[Agent tools](../GLOSSARY.md#agent-tool) with names, descriptions and JSON schemas
([ADR 0039](../adr/0039-webmcp-agent-tools.md)). Everything an agent does happens on screen, as if the visitor had
clicked: the panel, the URL and the popups follow.

| Tool            | Does                                                                                                  | Reads only |
| --------------- | ----------------------------------------------------------------------------------------------------- | ---------- |
| `list_layers`   | The layers (id, name, theme, short description, count, shown, new), themes and presets                | yes        |
| `get_view`      | Camera, layers shown with their counts, filters, past days, a [Share link](sharing.md)                | yes        |
| `show_layers`   | Layer ids, a theme or a preset (`highlights`, `all`, `none`, `osint`); replace, add or remove         | no         |
| `fly_to`        | A place by name (as in [Place search](place-search.md)), coordinates, or framing a layer              | no         |
| `set_filters`   | [What's new](whats-new.md), [Only what's here](area-filter.md) or a box, a past day                   | no         |
| `find_features` | Features near a point, in view or the largest, with title, value, time, link, live picture and source | yes        |
| `search_things` | Features of any layer by the words in their title ([Find a thing](feature-search.md))                 | yes        |
| `open_feature`  | Flies to one feature and opens its [Popup](popups.md)                                                 | no         |
| `start_tour`    | Starts the [Guided tour](tour.md)                                                                     | no         |

- `find_features`, `search_things` and `open_feature` return text from third-party repositories and are marked as untrusted content.
- At most 50 features per call; lines and areas are measured at their vertex nearest to the point asked about.
- A failing call returns `{ "error": "…" }`; an unknown layer id comes with suggestions.
- Not offered in [Embed mode](embed.md).

**Try it:** in Chrome 149 or later, switch on `chrome://flags/#enable-webmcp-testing` (or use the site once its
origin-trial token is set), open the site and call the tools from an agent or the Model Context Tool Inspector
extension. In a browser without WebMCP nothing is loaded.

**Origin trial:** register the site's origin at Chrome's origin-trial console and put the token into the repository
variable `WEBMCP_OT_TOKEN`; the deploy and collect workflows write it into `index.html` as a meta tag.

**Code:** `web/lib/agent-tools.ts` (definitions, layer choice, feature search, descriptions), `web/agent.ts`
(registration and actions), `web/main.ts` (loads it when the browser has WebMCP), `vite.config.ts` (origin-trial meta
tag). Tests: `test/agent-tools.test.ts`.
