# Geocoding

Sources that do not ship coordinates use the [Gazetteer](../GLOSSARY.md#gazetteer) through `ctx.gaz`
([ADR 0005](../adr/0005-gazetteer-from-open-datasets.md)):

| Method                        | Input                                       | Example                                  |
| ----------------------------- | ------------------------------------------- | ---------------------------------------- |
| `country(key)`                | ISO2, ISO3, numeric code, name, alias       | `country("DE")`, `country("Türkiye")`    |
| `countryByCurrency(code)`     | ISO 4217                                    | `countryByCurrency("ARS")` → Argentina   |
| `usState(key)`                | abbreviation, name, FIPS                    | `usState("CA")`                          |
| `usCounty(fips)`              | 5-digit FIPS                                | `usCounty("06037")` → Los Angeles County |
| `usCountyByName(name, state)` | county name and state                       | `usCountyByName("Allegheny", "PA")`      |
| `airport(code)`               | IATA or ICAO                                | `airport("FRA")`, `airport("KBOS")`      |
| `city(name, cc?, admin1?)`    | city name, optional ISO2 and admin1 code    | `city("Paris", "FR")`                    |
| `place(text)`                 | free text like "Austin, TX" or "London, UK" | best city, else state or country         |

Names are compared after removing accents, case and punctuation (`norm()`). Cities are matched largest-first.

**When the gazetteer is not enough** (river gauges, reservoirs, landmarks, Tokyo wards), hard-code the few coordinates in the
source file and add a comment saying where they come from.

**Refreshing the tables:** `npm run gazetteer` rewrites `collector/gazetteer/data/`. Commit the result.
