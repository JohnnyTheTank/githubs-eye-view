# 0023: Hold back a result that has collapsed

- Status: Accepted
- Date: 2026-12-11

## Context

A failing source keeps its last good data ([ADR 0007](0007-failure-isolation.md)), and so does a source that returns
nothing. A source that still parses but suddenly delivers a handful of rows, for example because the upstream file was
cut off half-way, overwrites a good layer with a broken one and nobody notices.

## Decision

When a source had at least 20 [Features](../GLOSSARY.md#feature) and now returns less than 10 % of that, the
[Collector](../GLOSSARY.md#collector) does not write the file. The [Manifest](../GLOSSARY.md#manifest) records
`status: "held"`, `heldSince` and `heldCount`, and keeps the old count. After 3 days the smaller result is believed and
taken. Sources named with `npm run collect -- --only` are never held back: someone changed or picked them on purpose,
which includes the deploy of a changed source.

## Consequences

- A broken upload upstream no longer empties a layer; the panel says it is showing older data and the
  [Run report](../GLOSSARY.md#run-report) lists it.
- A real collapse (a season ends, a mass event is over) shows up 3 days late.
- Layers with fewer than 20 features are not protected: for them large swings are normal.
