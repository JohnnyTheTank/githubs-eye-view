# 0007: Isolate failures per source and keep stale data

- Status: Accepted
- Date: 2026-12-11

## Context

With 100+ independent upstream repositories, some will fail on any given day: renamed files, format changes, timeouts.

## Decision

The [Collector](../GLOSSARY.md#collector) runs each source in its own `try/catch` with a 180 s timeout and 8 sources in
parallel. A failing source never stops the run. Its previous GeoJSON stays in place and the [Manifest](../GLOSSARY.md#manifest)
records `status: "error"`, the error text and the old `updatedAt`: the layer is [Stale](../GLOSSARY.md#stale). Downloads retry
three times on 429 and 5xx errors.

## Consequences

- The map always shows the last good data; the [Layer panel](../GLOSSARY.md#layer-panel) marks stale layers.
- Broken sources are visible in `data/manifest.json` and in the workflow log, so they can be fixed or removed.
- The workflow itself only fails when the collector crashes as a whole.
