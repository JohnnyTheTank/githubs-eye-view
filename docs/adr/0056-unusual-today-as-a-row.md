# 0056: "Unusual today" is a row like a theme

- Status: Accepted
- Date: 2026-12-25

## Context

[ADR 0044](0044-unusual-today.md) put "Unusual today" into the [Layer panel](../GLOSSARY.md#layer-panel) as a section
that was always open. With up to 12 entries of three lines each it pushed the [Themes](../GLOSSARY.md#theme) out of
sight, could not be closed, and its layers could only be switched on one by one
([issue 72](https://github.com/JohnnyTheTank/githubs-eye-view/issues/72)).

## Decision

- "Unusual today" is a row above the themes that looks and works like a theme's: a name that unfolds the list, a count,
  and "Show", which puts exactly its layers on the map and then reads "Hide".
- It is closed at the start, and like the themes it does not remember that it was open.
- "Show" also goes to today's data, because that is what is unusual. What a click on an entry does stays as it was.
- What is found, and how, stays as in ADR 0044; only its "Where" changes.

Left out: a button in the panel's button rows. It could switch the layers on, but not say what is unusual about them.

## Consequences

- The themes are in view again when the page opens.
- What is unusual takes one more click to read. The count in the row says that there is something.
- It is not a real theme: its layers change every day and also stand in their own themes, so it is not in
  `collector/lib/themes.ts`.
