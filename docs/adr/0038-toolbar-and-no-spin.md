# 0038: One toolbar top right, and no idle spin

- Status: Accepted
- Date: 2026-12-11

## Context

The controls had grown one at a time: a star link, the place search and "Only what's here" stacked top right in three
sizes, and a panel row of six chips ("Highlights", "OSINT", "Everything", "Clear", "Spin", "Share") with emoji next to
plain text. Nothing showed which preset was on, "Clear" sat between the presets as if it were one, and "Spin" toggled
a rotation that stopped at the first touch anyway.

## Decision

- One set of buttons and fields for the whole page ([UI system](../topics/ui-system.md)): outline, ghost, primary and
  icon buttons in three heights, one pressed state, one focus ring, line icons drawn for the project.
- Top right is one [Toolbar](../GLOSSARY.md#toolbar): the place search, then icon buttons with tooltips for the
  [Area filter](../GLOSSARY.md#area-filter), sharing and the repository. Sharing moves there from the panel.
- The panel keeps two rows: the presets with icons, shown pressed while the map holds exactly their layers, and
  "What's new", "Surprise me", "Tour". "Clear" moves into the status line above the layer chips, where it only shows
  when something is on.
- The idle spin goes, with its chip. Jonathan chose to remove it rather than keep it without a switch.

## Consequences

- A demo or kiosk screen no longer turns by itself; the [Guided tour](../GLOSSARY.md#guided-tour) is the moving demo.
- Fewer camera calls compete: popups, the tour, the place search and the time slider no longer have to stop a rotation.
- Icon-only buttons need an accessible name and a tooltip; on touch screens there is no tooltip, so the area filter
  shows its words whenever it has something new to offer ("Search this area").
- Placing the share note and the place list under the toolbar means the two can overlap; the share note closes by
  itself after 12 seconds.
