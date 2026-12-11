# 0027: Embed mode is a query parameter of the same page

- Status: Accepted
- Date: 2026-12-11

## Context

Others should be able to show a view of the map inside their own page.

## Decision

`?embed=1` switches the one app into [Embed mode](../GLOSSARY.md#embed-mode); there is no second page or build. The view
stays in the hash like in every [Share link](../GLOSSARY.md#share-link). Inside an embed the app neither reads nor writes
the visitor's remembered layers, does not spin, and leaves plain scrolling to the surrounding page.

## Consequences

- Every share link can be embedded, and a fix to the app reaches all embeds.
- An embed loads the whole app, including the parts it hides.
- An embed without layers in its address follows the [Featured layers](../GLOSSARY.md#featured-layers), so it can change
  over time.
