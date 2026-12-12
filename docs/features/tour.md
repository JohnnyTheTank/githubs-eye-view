# Guided tour

**What:** the [Guided tour](../GLOSSARY.md#guided-tour) has nine stops, each with a short text, its own layers and a
camera position.

It starts by itself on the first visit ([ADR 0031](../adr/0031-tour-on-the-first-visit.md)): only when the map is
opened without a [Share link](../GLOSSARY.md#share-link), not in an embed, and when the browser has neither a remembered
selection nor an earlier tour. There is no button for it ([ADR 0053](../adr/0053-no-tour-button.md)): to see it again,
clear the site's data. In browsers with WebMCP an agent can start it too ([Agent tools](agent-tools.md)).

- **Next** and **Back** move between the stops; **×**, Escape or **Done** end it. Escape inside a text field only
  clears that field.
- Keyboard focus moves into the card when the tour starts, also by itself, and goes back to where it was at
  the end, or to the map when nothing had it.
- Ending the tour puts the visitor's own layers back. The tour's layers are not remembered in `localStorage`.
- On phones the panel closes and the card sits at the bottom.

**Code:** `web/tour.ts`; the stops are in `web/lib/tour-steps.ts`, each naming its layers like a
[Share link](../GLOSSARY.md#share-link). `test/tour.test.ts` checks that every named lens, theme and layer exists.
