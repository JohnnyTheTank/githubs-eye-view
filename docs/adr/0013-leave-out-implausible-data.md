# 0013: Leave out data that looks implausible

- Status: Accepted
- Date: 2026-12-11

## Context

Upstream repositories are not curated by us. One of them ships "tracks of named whales" with evenly rounded coordinates
and a humpback that alternates between Massachusetts and Hawaii every few months. It reads like sample data, and the lines
cross the continent on the globe.

## Decision

A dataset that is physically implausible or looks like placeholder data is not shown, even when its repository is active.
The [Source](../GLOSSARY.md#source) for it is removed; other datasets from the same repository can stay.

## Consequences

- The `whale-trails` layer was dropped; the whale sightings (each with a link to the reporting page) stay.
- The map still shows upstream data as-is. We do not verify individual records.
- The `line` [Style](../GLOSSARY.md#style) remains supported for future sources.
