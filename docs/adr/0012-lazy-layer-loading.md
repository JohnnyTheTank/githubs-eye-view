# 0012: Load layers lazily in the browser

- Status: Accepted
- Date: 2026-12-11

## Context

All layers together are tens of megabytes. Loading them all at start would make the first view slow.

## Decision

The [Globe](../GLOSSARY.md#globe) loads only the [Manifest](../GLOSSARY.md#manifest) at start, then the GeoJSON of
[Featured layers](../GLOSSARY.md#featured-layers) (or the layers the visitor had on last time, kept in `localStorage`).
Every other layer is fetched when it is switched on and removed from the map when it is switched off.

## Consequences

- Fast first paint; "All" still works but downloads everything.
- The view (centre, zoom) is kept in the URL hash (`#view=`) so a link reproduces the camera.
