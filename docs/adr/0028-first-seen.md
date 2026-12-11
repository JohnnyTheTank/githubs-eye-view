# 0028: Mark features as new by when they were first seen

- Status: Accepted
- Date: 2026-12-11

## Context

Most [Sources](../GLOSSARY.md#source) publish their current state, not a list of changes, and many give no time per
record. Visitors cannot tell what was added since their last visit.

## Decision

The [Collector](../GLOSSARY.md#collector) compares each result with the previous one by title and first position and
gives features that were not there a [First seen](../GLOSSARY.md#first-seen) time. Features seen within 36 hours are
[New](../GLOSSARY.md#new-feature). A dataset with more than 60% new features is live data and shows none.

## Consequences

- Works for every source without code of its own.
- Nothing is new until the second run, and a source added today shows nothing new today.
- A renamed or moved feature counts as new (unless its source names it, [ADR 0032](0032-feature-keys.md)). A source that rewrites its titles every day looks live and is left out.
- A result cut down to the [Feature cap](../GLOSSARY.md#feature-cap) gets no dates: its sample shifts between runs.
- A live dataset hides real additions, and so does a small one where nearly everything changes at once.
