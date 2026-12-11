# 0026: Recolour the OpenFreeMap basemap in the app

- Status: Accepted
- Date: 2026-12-11

## Context

The dark style from OpenFreeMap draws land and water nearly black, water slightly lighter than land. On the
[Globe](../GLOSSARY.md#globe) the continents were hard to make out.

## Decision

Keep the hosted style and override the paint of a few of its layers after it loads (`web/basemap.ts`): land lighter
than the ocean, brighter borders. We do not ship a style of our own.

The style's grey place labels (`rgb(101,101,101)`, black halo, 10 px) almost vanished on the lighter land, so place
labels get a light blue-grey colour, a crisp dark navy outline and 15 % larger text; all other labels stay hidden.

## Consequences

- No style file to host or update; tiles and fonts stay with OpenFreeMap ([ADR 0003](0003-maplibre-globe-and-openfreemap.md)).
- The overrides name layers of a third-party style. A renamed layer is skipped without an error and gets its original
  colour back.
