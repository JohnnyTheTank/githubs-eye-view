# 0016: Group layers by theme in the panel

- Status: Accepted
- Date: 2026-12-11

## Context

Four [Categories](../GLOSSARY.md#category) with up to 94 alphabetical checkboxes each cannot be browsed.

## Decision

Every source names one [Theme](../GLOSSARY.md#theme) (`collector/lib/themes.ts`, 14 of them). The panel lists themes, each
with "Show" to put only that theme on the map; layers unfold underneath. A search over all layers and a list of the layers
currently on complete it. A theme is a required field, so a new source cannot be forgotten.

## Consequences

- A visitor reaches "all flights" or "all animals" with one click.
- Categories remain only for fallback colours and the [Source catalogue](../sources.md).
