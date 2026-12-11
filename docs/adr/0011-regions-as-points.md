# 0011: Show region-level data as region points

- Status: Accepted
- Date: 2026-12-11

## Context

About a third of the sources report per country, US state or county, or district (travel safety, internet outages,
Netflix top 10, measles cases). A choropleth needs boundary polygons for every level, which are large and inconsistent.

## Decision

Region-level data becomes a [Region point](../GLOSSARY.md#region-point): one Point at the region's centre from the
[Gazetteer](../GLOSSARY.md#gazetteer), sized by `value`. Polygons are used only when the source itself ships them (power
outage areas, GPS-jamming cells).

## Consequences

- One rendering path for almost everything, and small files.
- Large countries get one dot, which reads as "this country" rather than "this exact place". The popup says which region it is.
