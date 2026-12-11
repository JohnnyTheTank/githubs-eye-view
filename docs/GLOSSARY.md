# Glossary

This file is the **single source of truth** for the words used in GitHub's Eye. Code comments, ADRs, feature pages and topic
pages link here instead of defining terms again. When you introduce a new term, add it here first (alphabetical order).

### Bidding zone

An electricity market area with one wholesale price (for example DE_LU, IT_NORD, DK1).

### Category

One of three groups a [Source](#source) belongs to: `nature` (environment, wildlife, geology, water, weather extremes),
`infrastructure` (energy, transport, internet, prices, public services) and `society` (health, safety, culture, oddities).
Categories drive the sections and accent colours of the [Layer panel](#layer-panel).

### CBP port of entry

A US Customs and Border Protection border crossing. Commercial lanes are the ones trucks use.

### Coarsened coordinates

Coordinates rounded to about 100 m (3 decimals) so that a dot cannot pin-point a home. Part of the privacy rule in [ADR 0008](adr/0008-privacy.md).

### Collection run

One execution of the [Collector](#collector). Every run writes a new [Manifest](#manifest).

### Collector

The Node.js program in `collector/run.ts` that runs every [Source](#source), cleans the result and writes the
[Data directory](#data-directory). It runs daily in the [Daily workflow](#daily-workflow) and locally with `npm run collect`.

### Daily workflow

The GitHub Actions workflow `.github/workflows/collect.yml`. It runs the [Collector](#collector) on a schedule, commits the
[Data directory](#data-directory) and deploys the [Globe](#globe) to GitHub Pages.

### Data directory

`data/` at the repository root. Holds one `<id>.geojson` per [Layer](#layer) and the [Manifest](#manifest). It is generated,
committed by the [Daily workflow](#daily-workflow) and served at `/data/` by the web app.

### Day-ahead price

The wholesale electricity price fixed one day before delivery, per hour, in €/MWh, for a [Bidding zone](#bidding-zone).

### DHW

Degree heating weeks: NOAA Coral Reef Watch's measure of accumulated ocean heat stress (°C-weeks) that predicts coral bleaching.

### Enterococci

Gut bacteria counted (MPN per 100 mL) to judge whether beach water is safe.

### Even sample

Taking every k-th item so a capped [Layer](#layer) still covers the whole area.

### Evidence grade

The 1 to 5 scale a UFO-report source uses, from a single unverified claim to official confirmation.

### Feature

One thing on the map: a GeoJSON Feature with a Point, LineString or Polygon geometry and unified [Feature properties](#feature-properties).

### Feature cap

The maximum number of [Features](#feature) kept per [Layer](#layer): 8 000. Keeps the page light; see [ADR 0006](adr/0006-feature-cap-and-rounding.md).

### Feature properties

The unified property set every [Feature](#feature) carries: `title` (popup heading), `value` (number that drives the marker
size), `label` (short text version of the value), `time` (ISO timestamp of the observation), `url` (link to details) and
`extra` (a few raw fields shown as a table). Defined in `collector/lib/define.ts`.

### Featured layers

The [Layers](#layer) switched on for first-time visitors and by the "Highlights" button. Listed in `web/config.ts`.

### Felt earthquake

An earthquake that people reported feeling (BMKG: "gempa dirasakan"), as opposed to every recorded event.

### Flood warning level

The Environment Agency's three notices from lowest to highest: flood alert, flood warning, severe flood warning.

### Gazetteer

The lookup tables that turn names and codes into coordinates: countries (ISO2/ISO3/name/currency), US states, US counties
(FIPS), airports (IATA/ICAO) and cities with 15 000+ inhabitants. Built by `npm run gazetteer` into
`collector/gazetteer/data/`, used through `ctx.gaz`. See [Geocoding](topics/geocoding.md).

### GBFS

General Bikeshare Feed Specification, the standard feed format for bike-share station status.

### GDELT tone

GDELT's average sentiment score of news articles; negative values mean gloomier coverage.

### Git scraping

The practice of running a scheduled job (usually a GitHub Action) that downloads a data feed and commits it to a git
repository, so the repository holds a fresh copy plus its full history. Term coined by Simon Willison. Every [Source](#source)
is a git-scraping repository.

### Globe

The web app in `web/`: a MapLibre GL map in globe projection on a dark basemap, with the [Layer panel](#layer-panel).

### GPS jamming square

A 0.5° grid cell in which aircraft reported degraded GPS accuracy (gpsjam.org method).

### Groundwater percentile

Where a well's current level ranks against its own history (0 = lowest ever, 100 = highest).

### HAB advisory

A caution, warning or danger notice at a water body because of toxic cyanobacteria (harmful algal bloom).

### Helper file

A file in `collector/sources/` whose name starts with `_`. It holds code shared by several [Sources](#source) and is not loaded as a source itself.

### IODA

Internet Outage Detection and Analysis, which detects internet outages. OONI, a related project, measures internet censorship.

### IP prefix

A block of IP addresses announced in the internet's routing system (BGP).

### Layer

What a [Source](#source) becomes on the [Globe](#globe): one GeoJSON file, drawn with one [Style](#style), switchable in the
[Layer panel](#layer-panel). One source produces exactly one layer.

### Layer panel

The sidebar of the [Globe](#globe): [Categories](#category), a checkbox per [Layer](#layer), search, presets and attribution.

### Manifest

`data/manifest.json`: the list of all [Layers](#layer) with name, repository, category, style, colour, unit, licence,
feature count, [Status](#status) and timestamps. The [Globe](#globe) reads it first.

### Normalised value

`_v`, a number between 0 and 1 the [Globe](#globe) computes per [Layer](#layer) from `value` (2nd to 98th percentile), so
marker sizes are comparable across layers with very different units.

### NWS flood category

The action, minor, moderate or major flood stage of a US river gauge.

### Parallel exchange rate

The black-market or peer-to-peer price of a currency. The gap is its premium in percent over the official central-bank rate.

### Pollen index

France: 1 (very low) to 6 (extremely high) per commune, published by the regional air-quality agencies.

### Raw URL

`https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}`: how the [Collector](#collector) downloads files from a
[Source](#source) without cloning it.

### Region point

A [Feature](#feature) placed at the centre of a country, state, county or district because the source only reports data per
region. Its `value` drives the size.

### River stage

Water height above a gauge's own zero point, not above sea level.

### SNOTEL

The US network of automated snow and weather stations in the western United States.

### Source

One GitHub repository (or one dataset inside it) that the [Collector](#collector) reads, defined in
`collector/sources/<id>.ts` with `defineSource()`. The `id` is kebab-case and equals the file name. See
[Adding a source](topics/adding-a-source.md).

### Source catalogue

`docs/sources.md`: generated list of every [Source](#source) with repository, category and licence (`npm run docs:sources`).

### Stale

A [Layer](#layer) whose last [Collection run](#collection-run) failed. The previous GeoJSON file stays in place and the
[Manifest](#manifest) keeps the old count and `updatedAt`, so the map still shows the last good data. See
[ADR 0007](adr/0007-failure-isolation.md).

### Status

Per [Layer](#layer) in the [Manifest](#manifest): `ok` (fresh data this run), `empty` (the source returned nothing, e.g. no
active shelters) or `error` (the run failed; the layer is [Stale](#stale) if older data exists).

### Style

How a [Layer](#layer) is drawn: `point` (glowing circles sized by [Normalised value](#normalised-value)), `heat` (heatmap for
dense point clouds), `line` (tracks and routes) or `fill` (polygons such as outage areas).

### Sub-satellite point

The spot on Earth directly below a satellite at a given moment. This is where satellites are drawn.

### SWE

Snow water equivalent: the depth of water the snowpack would make if melted.

### USDM class

US Drought Monitor class from D0 (abnormally dry) to D4 (exceptional drought).

### Volcano alert level

PHIVOLCS scale from 0 (normal) to 5 (hazardous eruption).

### WARN notice

A US mass-layoff or closure notice that the WARN Act requires employers to file with the state.

### WastewaterSCAN level

The category from 0 ("not calculated") to 6 ("very high") that the WastewaterSCAN dashboard gives each pathogen at a sewage plant.
