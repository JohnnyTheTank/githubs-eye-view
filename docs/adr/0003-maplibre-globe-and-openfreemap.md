# 0003: MapLibre GL globe with the OpenFreeMap dark basemap

- Status: Accepted
- Date: 2026-12-11

## Context

The user wanted a dark 3D globe in the spirit of "god's eye" views. Options were MapLibre GL (globe projection since v5),
CesiumJS (true 3D, heavy, Ion token for good imagery) and deck.gl.

## Decision

Use MapLibre GL JS v6 with `projection: globe` and an atmosphere `sky`, on the free, key-less
[OpenFreeMap](https://openfreemap.org) `dark` style. The basemap's road and POI labels are hidden so the data glows. Points
get a blurred halo plus a solid core; dense clouds can use a heatmap ([Style](../GLOSSARY.md#style)).

## Consequences

- No API keys or accounts; works on GitHub Pages.
- MapLibre v6 is ESM-only and needs the worker URL set explicitly (`setWorkerUrl` with Vite's `?worker&url`).
- "zoom" may only be the input of a top-level `interpolate`, so per-feature size factors go into each zoom stop.
- No real terrain; fine for a data map.
