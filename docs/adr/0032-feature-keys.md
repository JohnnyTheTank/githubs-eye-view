# 0032: Sources can name their features, and daily samples stay put

- Status: Accepted
- Date: 2026-12-11

## Context

[ADR 0028](0028-first-seen.md) recognises a feature by title and first position. On the first day,
[What's new](../features/whats-new.md) showed many things that were not new. Replaying the sources with the upstream
files of 10 and 11 December 2026 reproduced the published numbers and showed one cause per source:

- `bike-share-stations` took 300 stations per city at even steps through the list. One station more or less moved every
  later step, so other stations were picked: 1,234 of 6,586 "new" within a day.
- `france-fuel-prices` is one dot per grid cell, placed at the mean of the stations reporting and named after their most
  common town. Both change as stations report: 279 of 1,554.
- `singapore-ev-chargers` renames the same sites and moves them by some metres: 82 of 2,849.

## Decision

- A source can give a feature a [Feature key](../GLOSSARY.md#feature-key). A feature is the same as before if its key,
  or its title and first position, were in the previous result.
- A source that samples every day picks by a hash of the key (`sampleByKey`), not by place in the list.
- The first time a source gives keys, nothing is dated, because its sample may change with them.
- Keys here: station id (bike share), grid cell (fuel price grids), car park number (Singapore; without one, operators,
  number of connectors and position to about 100 m), position and operator (India).

## Consequences

- On the same files, a day apart: bike share 12, France 3, Singapore 22.
- Singapore sites without a car park number that move across a 100 m step still count as new, and a second site with the
  same operators and size within that step would not.
- A source without keys behaves as before. When a dataset shows implausibly many new features, a key is the fix.
- Remembering features that are missing for some days was not needed for these causes and is not done.
