# 0005: Build our own gazetteer from open datasets

- Status: Accepted
- Date: 2026-12-11

## Context

Many sources report places as names or codes: ISO country codes, US county FIPS, IATA airport codes, city names. Calling a
geocoding API for each would be slow, rate-limited and often needs a key.

## Decision

`npm run gazetteer` downloads open reference data once and writes compact JSON tables to `collector/gazetteer/data/`
(committed, about 3.5 MB): countries from mledoze/countries (ODbL), US counties from the US Census Gazetteer (public
domain; state centres are land-weighted means of county centres), airports from OurAirports (public domain) and cities with
15 000+ inhabitants from GeoNames (CC BY 4.0). Sources use them through `ctx.gaz`. See [Geocoding](../topics/geocoding.md).

## Consequences

- Geocoding is instant, offline and deterministic.
- Small villages and local station names are not covered; sources hard-code such coordinates with a comment.
- GeoNames requires attribution, which the README and [Licences](../topics/licences-and-attribution.md) provide.
