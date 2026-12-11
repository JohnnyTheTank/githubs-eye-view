# Guided tour

**What:** the "Tour" button in the panel starts the [Guided tour](../GLOSSARY.md#guided-tour): nine stops, each with a short
text, its own layers and a camera position.

It also starts by itself on the first visit ([ADR 0031](../adr/0031-tour-on-the-first-visit.md)): only when the map is
opened without a [Share link](../GLOSSARY.md#share-link), not in an embed, and when the browser has neither a remembered
selection nor an earlier tour. To see it again like a newcomer, clear the site's data.

- **Next** and **Back** move between the stops; **×**, Escape or **Done** end it. Escape inside a text field only
  clears that field.
- Keyboard focus moves into the card when the tour starts, also by itself, and goes back to where it was at the end.
- Ending the tour puts the visitor's own layers back. The tour's layers are not remembered in `localStorage`.
- On phones the panel closes and the card sits at the bottom.

**Code:** `web/tour.ts`; the stops are in `web/lib/tour-steps.ts`, each naming its layers like a
[Share link](../GLOSSARY.md#share-link). `test/tour.test.ts` checks that every named lens, theme and layer exists.
