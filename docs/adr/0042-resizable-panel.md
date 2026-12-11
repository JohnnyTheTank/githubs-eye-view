# 0042: A panel the visitor can make wider or narrower

- Status: Accepted
- Date: 2026-12-11

## Context

The [Layer panel](../GLOSSARY.md#layer-panel) was 360 px wide. Long layer names wrapped onto two or three lines, while
on a wide screen there was plenty of room beside the globe. On a laptop the globe needs that room instead. One width
does not fit both.

## Decision

- A handle on the panel's right edge (`web/panel-resize.ts`) changes the width by dragging, by the arrow keys
  (`role="separator"` with `aria-valuenow`), and goes back to the default with a double click.
- **Limits** (`web/lib/panel-width.ts`): at least 320 px, where the action buttons still fit in every language; at
  most 600 px, past which the layer rows gain nothing. The panel always leaves 500 px of the window to the map: the
  [Toolbar](../GLOSSARY.md#toolbar) top right is about 470 px wide and must not be covered. A small window never pushes
  the panel below the default 360 px; that is how it was before.
- The width is the custom property `--panel-w`. The panel, the time slider and the tour card read it, and the map's
  left padding follows the panel, so the globe stays centred in the free part.
- The chosen width is stored in `localStorage` (`githubs-eye:panel-width`; the default is not stored). An inline script
  in `index.html` sets it before the first paint, as for the colour scheme ([ADR 0040](0040-colour-scheme.md)).
  A narrower window squeezes the panel; widening the window again gives the chosen width back.
- On phones the panel is a sheet across the screen: no handle there, and none in an embed.

## Consequences

- The width is per browser, not part of a [Share link](../GLOSSARY.md#share-link): it is a matter of the visitor's
  screen, not of what the map shows.
- Anything new placed beside the panel must use `--panel-w` instead of a fixed offset.
