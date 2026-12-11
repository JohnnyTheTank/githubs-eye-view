# 0024: Sample evenly at the feature cap

- Status: Accepted
- Date: 2026-12-11

## Context

[ADR 0006](0006-feature-cap-and-rounding.md) kept the first 8 000 features. Many files are sorted by region or name, so
cutting off the end silently removes whole parts of a map.

## Decision

At the [Feature cap](../GLOSSARY.md#feature-cap) the [Collector](../GLOSSARY.md#collector) takes an
[Even sample](../GLOSSARY.md#even-sample) over the whole list (`sample()` in `collector/lib/geo.ts`, deterministic).
A source for which the order carries meaning (newest first, strongest first) cuts the list to `MAX_FEATURES` itself.

## Consequences

- A capped layer stays geographically representative.
- A source that sorts by importance and forgets to cut the list loses that priority; the guide for adding a source says
  so.
