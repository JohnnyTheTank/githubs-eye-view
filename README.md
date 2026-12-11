# GitHub's Eye View

**A "god's eye view" of the world, built from more than 480 GitHub repositories that scrape it every day.**

Flight paths, ships, ferries and rocket launches, but also the things nobody maps: bear sightings in Japan, broken
McDonald's ice-cream machines, GPS jamming, Antarctic icebergs, power outages on four continents, UFO reports, rat
sightings in New York, air-raid alerts in Ukraine, wastewater pathogens, mosquito eggs in Taiwan, and much more, all on
one dark 3D globe.

**Live map:** https://johnnythetank.github.io/githubs-eye-view/

## How it works

```
git-scraping repos ──raw files──▶ collector (daily GitHub Action) ──GeoJSON──▶ MapLibre globe on GitHub Pages
```

1. Every [source](docs/GLOSSARY.md#source) is a dataset in a public repository that keeps it fresh
   ([git scraping](docs/GLOSSARY.md#git-scraping)).
2. The [collector](docs/features/collector.md) downloads each one and turns it into uniform GeoJSON.
3. The [daily workflow](docs/features/daily-workflow.md) commits the [manifest](docs/GLOSSARY.md#manifest) and deploys the
   [globe](docs/features/globe.md) together with the layer data.

The full list of sources, with repositories and licences, is in **[docs/sources.md](docs/sources.md)**.

## Run it locally

```bash
npm install
npm run restore   # current data from the live site (or: GITHUB_TOKEN=$(gh auth token) npm run collect)
npm run dev
```

More in [Running locally](docs/topics/running-locally.md). To add a dataset, see [Adding a source](docs/topics/adding-a-source.md).

## Documentation

- [Glossary](docs/GLOSSARY.md): the single source of truth for project terms
- [Architecture decisions](docs/adr/README.md)
- [Features](docs/features/README.md)
- [Performance](docs/topics/performance.md)
- [Topics](docs/topics/README.md)

## Credits and licence

GitHub's Eye View is a non-commercial project.

Code: MIT. Layer data belongs to the linked repositories and their upstream publishers. Gazetteer data from
mledoze/countries (ODbL), US Census Bureau, OurAirports and GeoNames (CC BY 4.0). Basemap © OpenFreeMap, OpenMapTiles,
OpenStreetMap contributors. Details in [Licences and attribution](docs/topics/licences-and-attribution.md).

GitHub's Eye View is an independent project. It is **not affiliated with or endorsed by GitHub, Inc.**
