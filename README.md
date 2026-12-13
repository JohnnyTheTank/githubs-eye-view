# GitHub's Eye View

**A "god's eye view" of the world for open-source intelligence (OSINT), built from hundreds of GitHub repositories that
scrape it every day.**

<!-- stats:start -->
[![Collect and deploy](https://github.com/JohnnyTheTank/githubs-eye-view/actions/workflows/collect.yml/badge.svg)](https://github.com/JohnnyTheTank/githubs-eye-view/actions/workflows/collect.yml)
![336 layers](https://img.shields.io/badge/layers-336-39d0ff)
![639 datasets](https://img.shields.io/badge/datasets-639-39d0ff)
![569 repositories](https://img.shields.io/badge/repositories-569-39d0ff)
<!-- stats:end -->

<a href="https://johnnythetank.github.io/githubs-eye-view/">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/globe-light.png">
    <img src="docs/assets/globe.png" alt="A 3D globe covered in flight paths and glowing data points, with the layer panel on the left and the toolbar top right">
  </picture>
</a>

**[Open the live map →](https://johnnythetank.github.io/githubs-eye-view/)**

Airspace closures and GPS jamming, the shadow fleet and ship positions, conflict events, air-raid alerts, sanctions,
internet shutdowns and power outages, all on one globe, dark or light. And the things nobody maps: bear sightings in
Japan, broken McDonald's ice-cream machines, Antarctic icebergs, UFO reports and rat sightings in New York.

## Try these

- 🕵️ [The OSINT lens](https://johnnythetank.github.io/githubs-eye-view/#lens=osint)
- 🐻 [Bears in Japan](https://johnnythetank.github.io/githubs-eye-view/#view=5/38/139&layers=bear-sightings)
- 📡 [GPS jamming from Eastern Europe to the Gulf](https://johnnythetank.github.io/githubs-eye-view/#view=4.2/32/45&layers=gps-jamming)
- 🍦 [Broken McDonald's ice-cream machines](https://johnnythetank.github.io/githubs-eye-view/#layers=mcbroken)
- 🧊 [Antarctic icebergs](https://johnnythetank.github.io/githubs-eye-view/#view=2/-70/0&layers=antarctic-icebergs)
- 🚢 [Everything at sea](https://johnnythetank.github.io/githubs-eye-view/#theme=ships)
- 🎯 [Everything around the Baltic Sea](https://johnnythetank.github.io/githubs-eye-view/#view=4/59/20&area=9,53,31,66)

A first visit starts with a short tour.

- **Toolbar, top right:** "Find a place…" flies to any town, street or sight. "Only what's here" shows every layer
  that has something in the part of the map on screen, cut down to it. "Share" copies a link to the current view, or
  the code to [embed it](docs/features/embed.md) in your own page. The last two buttons switch the
  [language](docs/features/languages.md) (English, Deutsch, Français, Español, Italiano, Português, 日本語, 中文) and
  the [colour scheme](docs/features/colour-scheme.md) (automatic, light, dark).
- **Panel, on the left:** "Highlights", "OSINT" and "Everything" pick the layers; "What's new" shows only what
  appeared since yesterday and "Surprise me" flies to something random. Search finds a layer by name, repository or
  theme.
- **Bottom:** a slider plays through the last two weeks.

Click a dot to see what it is and which repository it came from. The address bar always holds a link to what you see.

## For OSINT work

- **One lens across all themes:** the [OSINT button](docs/features/layer-panel.md) shows airspace, shipping, conflict,
  sanctions, internet and outage layers together.
- **One area across all layers:** [Only what's here](docs/features/area-filter.md) filters every layer to the visible
  part of the map; the link keeps the area.
- **Feeds:** [Atom feeds](docs/features/feeds.md) of what is new, for the OSINT layers (`feed/new.xml`) and for every
  layer (`feed/<layer>.xml`), for any feed reader.
- **Provenance:** every popup links the repository the data came from.
- **History:** a [time slider](docs/features/time-slider.md) plays through the last two weeks, and
  [daily archives](docs/features/archive.md) keep more.
- **Raw data:** GeoJSON without a key, see [Use the data](#use-the-data).

## For AI agents

The page offers [agent tools](docs/features/agent-tools.md) through [WebMCP](https://github.com/webmachinelearning/webmcp):
an AI agent in the browser can list and show layers, fly to a place, set filters, find things near a point and open
their popups. Everything it does happens on screen, as if the visitor had clicked. Text from the repositories is
marked as untrusted. For now this needs Chrome 149 or later with WebMCP switched on; other browsers load nothing.

## What is on the map

<!-- themes:start -->
| Theme | Layers | For example |
|---|---:|---|
| ✈️ Flights & airspace | 19 | Paths airliners actually flew, GPS jamming (daily) |
| 🚢 Ships & seaways | 12 | Ship positions (AIS), Navigation warnings |
| 🚆 Rail, road & city transit | 35 | Road closures and incidents, Free parking spaces |
| 🛰️ Space & sky | 11 | Satellites overhead now, Aurora right now |
| 🔥 Quakes, fires & floods | 22 | Lightning strikes, Earthquakes |
| 🌊 Weather, water & snow | 29 | Antarctic icebergs, River and lake levels |
| 🐻 Wildlife | 20 | Bear sightings, Whale sightings |
| 🌿 Air, land & farming | 29 | Air quality, Land and forest changes seen from space |
| ⚡ Power & charging | 17 | Power outages, Electric car chargers |
| 🌐 Internet & tech | 23 | VPN servers, Tor relays |
| 💶 Prices, money & jobs | 27 | Fuel prices, Job openings |
| 🩺 Health | 29 | Pharmacies on night duty, COVID in wastewater |
| 🛡️ Conflict & safety | 17 | Ukraine air-raid alerts (7 days), Government travel warnings |
| 🛸 City life & oddities | 46 | UFO sighting reports, Broken McDonald's ice-cream machines |
<!-- themes:end -->

Every layer with its repository and licence: **[source catalogue](docs/sources.md)**.

## How it works

```
git-scraping repos ──raw files──▶ collector (daily GitHub Action) ──GeoJSON──▶ MapLibre globe on GitHub Pages
```

1. Every [source](docs/GLOSSARY.md#source) is a dataset in a public repository that keeps it fresh
   ([git scraping](docs/GLOSSARY.md#git-scraping)).
2. The [collector](docs/features/collector.md) downloads each one and turns it into uniform GeoJSON. A source that fails
   keeps its last good data.
3. The [daily workflow](docs/features/daily-workflow.md) commits the [manifest](docs/GLOSSARY.md#manifest) and deploys
   the [globe](docs/features/globe.md) together with the layer data. A push publishes new code without collecting
   everything again.

There is no server and no database.

## Use the data

The files behind the map are public, as GeoJSON, with no key:

```bash
curl -s https://johnnythetank.github.io/githubs-eye-view/data/manifest.json
curl -s https://johnnythetank.github.io/githubs-eye-view/data/usgs-earthquakes.geojson
```

Every day is also kept as an archive in the
[releases](https://github.com/JohnnyTheTank/githubs-eye-view/releases), as GeoJSON files and as one Parquet table you can
query with DuckDB or pandas. The data keeps the licence of its source.
Details: [Using the data](docs/topics/using-the-data.md).

## Add a source

A source is one file, `collector/sources/<id>.ts`, and is picked up automatically:

```ts
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "usgs-earthquakes",
  name: "Earthquakes M2.5+ (USGS)",
  repo: "simonw/usgs-scraper",
  category: "nature",
  theme: "hazards",
  description: "Every magnitude 2.5+ earthquake worldwide in the past day.",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "usgs.json"));
    return compact(
      fc.features.map((f: any) =>
        point(f.geometry.coordinates[0], f.geometry.coordinates[1], { title: f.properties.place }),
      ),
    );
  },
});
```

The full checklist is in [Adding a source](docs/topics/adding-a-source.md). No time to write code?
[Suggest a repository](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=suggest-source.yml).

Does the map show your data? There is a [badge](docs/topics/badge.md) for your README.

## Run it locally

```bash
npm install
npm run restore   # current data from the live site (or: GITHUB_TOKEN=$(gh auth token) npm run collect)
npm run dev
```

More in [Running locally](docs/topics/running-locally.md).

## Privacy, licences and removal

- No private individuals on the map: names, handles and home addresses are dropped, and data about people is aggregated
  ([ADR 0008](docs/adr/0008-privacy.md)).
- Data is used unless its repository or publisher forbids it in writing
  ([ADR 0018](docs/adr/0018-use-unless-forbidden-in-writing.md)). Many repositories name no licence; those are shown
  with attribution.
- The place search, and an agent that flies to a place by name, send that name to [Photon](https://photon.komoot.io)
  (OpenStreetMap data); nothing else leaves the page by itself apart from map tiles
  ([ADR 0034](docs/adr/0034-place-search-through-photon.md)).
- "Load live picture" in a camera's popup fetches the picture straight from the operator named next to the button, who then
  sees your IP address. Without that click nothing is sent there
  ([ADR 0055](docs/adr/0055-live-images-on-request.md)).
- **Want something gone?** [Open a removal request](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=remove-data.yml)
  (public, so please without personal data).

## FAQ

**How current is it?** The collector reads every repository once a day. How current the data inside is depends on that
repository.

**Why is a layer empty or marked stale?** Its repository changed its format, moved a file, had nothing to report, or has
not changed its data for 30 days.
[Tell us](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=broken-layer.yml).

**Can I rely on it?** No. It is a window on public data, not a source for navigation, safety or money decisions.

**Is this a GitHub product?** No. GitHub's Eye View is an independent project, **not affiliated with or endorsed by
GitHub, Inc.**

## Documentation

- [Glossary](docs/GLOSSARY.md): the single source of truth for project terms
- [Architecture decisions](docs/adr/README.md)
- [Features](docs/features/README.md)
- [Topics](docs/topics/README.md), including [performance](docs/topics/performance.md) and the
  [UI system](docs/topics/ui-system.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Credits and licence

A non-commercial project. Code: [MIT](LICENSE); what that does not cover is in [NOTICE](NOTICE). Layer data belongs to
the linked repositories and their upstream publishers. Gazetteer data from mledoze/countries (ODbL), US Census Bureau,
OurAirports and GeoNames (CC BY 4.0). Basemap © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors. Fonts: Space
Grotesk and JetBrains Mono (OFL). Details in [Licences and attribution](docs/topics/licences-and-attribution.md).
