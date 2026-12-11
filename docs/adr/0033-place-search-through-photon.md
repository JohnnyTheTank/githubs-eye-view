# 0033: Place search through Photon

- Status: Accepted
- Date: 2026-12-11

## Context

Visitors want to go to a place by name instead of turning and zooming the globe. The site is static (GitHub Pages) and
sends nothing anywhere apart from the basemap tiles and its own files.

## Decision

The [Place search](../GLOSSARY.md#place-search) under the star button asks [Photon](https://photon.komoot.io), Komoot's
free geocoder over OpenStreetMap, in English: from three characters on, 350 ms after the last key, one request at a time.

A list of our own (countries and the 34,000 towns of the [Gazetteer](../GLOSSARY.md#gazetteer)) was the other option:
no third party and no limits, but no villages, streets or sights. Jonathan chose Photon.

## Consequences

- The typed text goes to photon.komoot.io; the list says so ("Places by Photon"). No cookies, no other data.
- Photon is offered under fair use without any promise. When it fails or refuses, the list says "Search is unavailable
  right now" and the rest of the map works.
- Photon matches names in the language asked for: in English, "Eiffel Tower" finds Paris and "München" still finds
  Munich, while some names only in other languages may be missed.
- Not in [Embed mode](../features/embed.md).
