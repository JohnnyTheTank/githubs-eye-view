# 0039: A light colour scheme next to the dark one

- Status: Accepted
- Date: 2026-12-11

## Context

The site was dark only: the basemap, the panel, the toolbar and every layer colour were made for a near-black globe.
Visitors on a light system, and anyone reading the map in daylight or printing a screenshot, got a dark page regardless.
Colours were spread over about forty literal values in `web/style.css`, three in `web/main.ts` (the sky) and two in
`web/layers.ts`.

## Decision

- A [Colour scheme](../GLOSSARY.md#colour-scheme) of light or dark. The toggle in the [Toolbar](../GLOSSARY.md#toolbar)
  cycles automatic → light → dark. Automatic follows `prefers-color-scheme`. The choice is stored in `localStorage`
  (`githubs-eye:scheme`). An embed can name one with `?scheme=light|dark`, and the embed code carries the visitor's
  explicit choice.
- **Tokens:** every colour in `web/style.css` is a custom property. The dark values sit in `:root` and the light values
  under `:root[data-scheme="light"]`. No rule below those two blocks names a colour of its own.
- **No flash:** a few lines of inline script in `index.html` set `data-scheme` before the first paint. The module code
  (`web/scheme.ts`) takes over from there. The CSS reads only the attribute, not the media query, so the two can never
  disagree.
- **The globe turns light too.** The same OpenFreeMap style is painted with a second palette (`web/basemap.ts`)
  instead of loading a second style. `setStyle` would remove the data layers, which would then have to be drawn again.
  Layers the dark style leaves near-black (roads, railways, buildings) get a light grey in the light scheme. Their own
  colours are remembered and come back in the dark one.
- **Layer colours:** sources pick colours that glow on the dark globe, so on the light one each is capped at an HSL
  lightness of 0.46 (`web/lib/colour.ts`). Hue and saturation stay, so a layer keeps its look. The heatmap peak turns
  dark instead of white, and point outlines turn white instead of black.

## Consequences

- The dark scheme looks as before. Switching repaints in place: layers, camera and popups stay.
- A new colour in CSS needs a value in both blocks. A colour drawn by MapLibre needs an entry in a palette in
  `web/basemap.ts` or `web/layers.ts`.
- In the light scheme, layers whose colours differed only in lightness now look more alike.
- The OG image and the favicon stay dark: they are the project's face, not part of the page's scheme.
