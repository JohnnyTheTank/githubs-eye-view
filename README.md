# GitHub's Eye

**A "god's eye view" of the world, built from 100+ GitHub repositories that scrape it every day.**

Not planes and ships, but the things nobody maps: bear sightings in Japan, broken McDonald's ice-cream machines, GPS
jamming, Antarctic icebergs, whale sightings, power outages on four continents, Cloudflare data centres, UFO reports, rat
sightings in New York, air-raid alerts in Ukraine, wastewater pathogens, Netflix number ones per country, and much more,
all on one dark 3D globe.

**Live map:** https://johnnythetank.github.io/githubs-eye/

## How it works

```
100+ git-scraping repos ──raw files──▶ collector (daily GitHub Action) ──GeoJSON──▶ data/ ──▶ MapLibre globe on GitHub Pages
```

1. Every [source](docs/GLOSSARY.md#source) is a public repository that commits fresh data at least daily
   ([git scraping](docs/GLOSSARY.md#git-scraping)).
2. The [collector](docs/features/collector.md) downloads each one, turns it into uniform GeoJSON and writes `data/`.
3. The [daily workflow](docs/features/daily-workflow.md) commits the data and deploys the [globe](docs/features/globe.md).

The full list of sources, with repositories and licences, is in **[docs/sources.md](docs/sources.md)**.

## Run it locally

```bash
npm install
GITHUB_TOKEN=$(gh auth token) npm run collect
npm run dev
```

More in [Running locally](docs/topics/running-locally.md). To add a dataset, see [Adding a source](docs/topics/adding-a-source.md).

## Documentation

- [Glossary](docs/GLOSSARY.md): the single source of truth for project terms
- [Architecture decisions](docs/adr/README.md)
- [Features](docs/features/README.md)
- [Topics](docs/topics/README.md)

## Credits and licence

Code: MIT. Layer data belongs to the linked repositories and their upstream publishers. Gazetteer data from
mledoze/countries (ODbL), US Census Bureau, OurAirports and GeoNames (CC BY 4.0). Basemap © OpenFreeMap, OpenMapTiles,
OpenStreetMap contributors. Details in [Licences and attribution](docs/topics/licences-and-attribution.md).

GitHub's Eye is an independent project. It is **not affiliated with or endorsed by GitHub, Inc.**
