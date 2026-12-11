# 0031: The tour starts by itself on the first visit

- Status: Accepted
- Date: 2026-12-11

## Context

The [Guided tour](../GLOSSARY.md#guided-tour) started only by its button. Someone new sees a globe full of dots and has to
find that button to learn what they are looking at.

## Decision

The tour starts by itself once, for a visitor who is new and opens the map without a particular view: no
[Share link](../GLOSSARY.md#share-link), not in [Embed mode](../GLOSSARY.md#embed-mode), and neither a remembered selection
nor an earlier tour in the browser's `localStorage`.

## Consequences

- First-time visitors get the explanation without looking for it; × or Escape ends it.
- Someone who follows a shared link sees what was shared, and gets the tour on their first plain visit.
- Without usable storage the tour never starts by itself.
- Whoever clears their browser data sees it again.
