# 0037: Filter by area in the browser, over every layer

- Status: Accepted
- Date: 2026-12-11

## Context

Visitors look for one place ("Dachau") and want to see everything the site has there, and nothing else. The
[Catalogue](../GLOSSARY.md#catalogue) has no positions, so the browser cannot tell which layers have something in a
place without their [Map files](../GLOSSARY.md#map-file).

## Decision

The [Area filter](../GLOSSARY.md#area-filter) puts every layer with data on the map, filtered down to the visible area,
and drops the layers that turn out empty before they are drawn. Points count when they lie inside; lines and areas
when their bounding box overlaps the area. The area stays as it was at the press; after a move, the button offers to
search the new view. Jonathan chose all layers (not only those on the map) and a fixed area (not one that follows the
camera).

A spatial index written at build time (which layers have something in which grid cell) would load only the layers that
can match. It was left out for now: the first press loads what "Everything" loads (about 1.9 MB compressed in December
2026), and later presses mostly revalidate. It is the next step if the data grows much further.

## Consequences

- The first press takes as long as "Everything"; the progress bar shows it.
- A long line or a large area whose box reaches into the view counts, even when its shape passes by. The test is cheap
  and does not miss lines that cross the view without a vertex in it.
- A filter that followed the camera would switch layers on and off while the visitor drags; the fixed area does not.
- Links carry the area (`area=w,s,e,n`), so a filtered view can be shared.
