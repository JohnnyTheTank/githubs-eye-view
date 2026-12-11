# 0006: Cap features per layer and round coordinates

- Status: Accepted
- Date: 2026-12-11

## Context

Some sources have tens of thousands of rows (all UK filling stations, full history files). The globe must stay smooth on a
laptop during a demo.

## Decision

The [Collector](../GLOSSARY.md#collector) keeps at most 8 000 [Features](../GLOSSARY.md#feature) per layer
([Feature cap](../GLOSSARY.md#feature-cap)) and rounds coordinates to 4 decimals (about 11 m). Sources are expected to keep
only fresh data (latest snapshot or last few days) and to aggregate when that is more meaningful.

## Consequences

- Layer files stay small, and git diffs of `data/` stay readable.
- Truncation is silent; a source that needs a smarter choice than "first 8 000" must sort or filter itself.
