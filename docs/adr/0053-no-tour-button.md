# 0053: No Tour button in the panel

- Status: Accepted
- Date: 2026-12-12

## Context

The panel's second row held four buttons, one of them "Tour". Since [ADR 0031](0031-tour-on-the-first-visit.md) the
[Guided tour](../GLOSSARY.md#guided-tour) starts by itself for everyone new, so the button only served to see it again.

## Decision

The button goes. The tour itself stays: it starts by itself on the first visit, and an agent can start it with the
`start_tour` [tool](../features/agent-tools.md). This changes the panel row described in
[ADR 0038](0038-toolbar-and-no-spin.md).

## Consequences

- The row is shorter: "What's new", "Hotspots" and "Surprise me".
- A visitor can no longer start the tour by hand. Someone who skipped it, or whose first visits all came from shared
  links with a selection now remembered, sees it only after clearing the site's data.
- When the tour ends and nothing had the keyboard focus before, the focus goes to the map instead of the button.
