# 0036: Present the project as OSINT, with a lens across themes

- Status: Accepted
- Date: 2026-12-11

## Context

The project presented itself as a "god's eye view" of curiosities. Much of what it shows is
[OSINT](../GLOSSARY.md#osint) material: airspace closures, GPS jamming, ship positions, conflict events, sanctions,
internet and power outages. A visitor looking for that could not tell, and the layers are spread over several
[Themes](../GLOSSARY.md#theme).

## Decision

- Titles, descriptions and the README lead with OSINT. The playful layers stay, as proof of how broad the map is.
- A [Lens](../GLOSSARY.md#lens) gathers layers across themes. The OSINT lens is the first one, listed in
  `web/lib/lenses.ts`, with its own button, share link (`lens=osint`) and tour stop.
- No new theme and no moves between themes: a [Source](../GLOSSARY.md#source) still has exactly one.
- The first visit still shows the [Featured layers](../GLOSSARY.md#featured-layers), so the first view is no heavier.
- The limits stay as they are, and apply to every lens:
  - No private individuals, and no tracking of people ([ADR 0008](0008-privacy.md)).
  - Public data, aggregated where it is about people, with coordinates as coarse as before.
  - Not a source for navigation, safety, operational or money decisions.
  - Non-commercial ([ADR 0018](0018-use-data-unless-reuse-is-forbidden.md)).
- The limits are written down here and in the documentation, not as a banner in the app.

## Consequences

- The lens is a hand-picked list: a new source that fits has to be added to it.
- Readers may expect investigative tools such as lookups of people or accounts. The project does not offer them.
