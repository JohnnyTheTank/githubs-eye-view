# 0019: Keep the layer selection in the URL hash

- Status: Accepted
- Date: 2026-12-11

## Context

The camera was always in the URL (`#view=`, [ADR 0012](0012-lazy-layer-loading.md)), but the layers only reached it
through the "Share" button, as a query (`?layers=…`). Copying the address bar shared the view without its layers.

## Decision

The selection lives in the hash next to the camera (`#view=…&theme=ships`) and is rewritten with
`history.replaceState` on every change. MapLibre keeps hash parameters it does not own, so both parts coexist. The
query of older links is still read and then moved into the hash.

## Consequences

- The address bar is always a [Share link](../GLOSSARY.md#share-link); "Share" only copies it.
- The hash changes no page load and no server request, and `replaceState` adds no history entries.
- A hand-picked selection of many layers makes a long URL; "everything" and whole themes stay short.
