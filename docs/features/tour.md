# Guided tour

**What:** the "Take the tour" button starts the [Guided tour](../GLOSSARY.md#guided-tour): eight stops, each with a short
text, its own layers and a camera position. It never starts by itself.

- **Next** and **Back** move between the stops; **×**, Escape or **Done** end it.
- Ending the tour puts the visitor's own layers back. The tour's layers are not remembered in `localStorage`.
- On phones the panel closes and the card sits at the bottom.

**Code:** `web/tour.ts`; the stops are in `web/lib/tour-steps.ts`, each naming its layers like a
[Share link](../GLOSSARY.md#share-link). `test/tour.test.ts` checks that every named theme and layer exists.
