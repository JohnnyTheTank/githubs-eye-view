# 0039: Agent tools through WebMCP

- Status: Accepted
- Date: 2026-12-11

## Context

AI agents in the browser increasingly operate pages for people ("what is burning near Lisbon right now?"). On this site
they can only look at screenshots of a WebGL globe and click blindly: the dots carry no text, and a popup shows one
feature at a time. [WebMCP](../GLOSSARY.md#webmcp) lets a page offer its actions as named tools with a JSON schema.

## Decision

The page registers eight [Agent tools](../GLOSSARY.md#agent-tool) with the imperative API
(`document.modelContext.registerTool`): list layers, describe the view, show layers, fly to, set filters, find
features, open a feature and start the tour. They call what the panel and the toolbar call (`LayerStore`, the area
filter, the popups, the tour), so the visitor sees everything an agent does, and the URL and the panel follow.

- **Imperative, not declarative.** The declarative form (`toolname` on a `<form>`) would fit only the place search;
  the map's actions are not forms.
- **Only what the page already shows.** The tools read the same map files and detail chunks as the popups; there is no
  new data and no server.
- **Third-party text is marked.** Titles and details come from other people's repositories. The tools that return them
  carry `untrustedContentHint` and say in their description that the text is data, not instructions.
- **Loaded on demand.** `web/agent.ts` is imported only when the browser has `modelContext`; other visitors download
  nothing more. An embed registers no tools.
- **Origin trial by build variable.** Chrome offers WebMCP as an origin trial. The token is read from
  `WEBMCP_OT_TOKEN` at build time (a repository variable in the workflows) and written as a meta tag; without it the
  tools work where WebMCP is switched on by flag or by an extension.
- The early preview's `navigator.modelContext` is used when `document.modelContext` is missing; it gets its results as
  MCP text content.

## Consequences

- An agent can answer questions about the data without reading pixels, and can show the visitor what it found.
- The tools depend on a proposal that may still change; the registration is a few lines in `web/agent.ts`.
- `find_features` decodes the layers on the map in the browser; with "Everything" on, the first call takes a moment.
- A failing tool returns `{ error }` with a message the agent can act on (an unknown id comes with suggestions).
