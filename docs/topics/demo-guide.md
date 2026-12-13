# Demo guide

Live map: https://johnnythetank.github.io/githubs-eye-view/

## Before you start

- In a browser that has never opened the map the [Guided tour](../features/tour.md) starts by itself; end it with ×.
- Click **Highlights**: the browser remembers the last layer selection.
- Reload the page to get the current data.

## A five-minute tour

The "Tour" button in the panel does a shorter version of this by itself ([Guided tour](../features/tour.md)). The
steps below are for presenting it yourself.

1. **Open the map** on the whole [Globe](../GLOSSARY.md#globe). One sentence: "This is open-source intelligence from
   GitHub repositories that scrape the world every day: airspace, shipping and conflicts, but also bears and broken
   ice-cream machines."
2. **OSINT:** press **OSINT**: airspace, shipping, conflict, sanctions, internet and outage layers together.
3. **Themes:** in the [Layer panel](../GLOSSARY.md#layer-panel) press "Show" next to _Flights & airspace_, then
   _Ships & seaways_, then _Wildlife_.
4. **Bears in Japan:** https://johnnythetank.github.io/githubs-eye-view/#view=5/38/139&layers=bear-sightings and click a
   dot. Show the link to the repository in the popup.
5. **GPS jamming** (the red squares): https://johnnythetank.github.io/githubs-eye-view/#view=4.2/32/45&layers=gps-jamming, from
   Eastern Europe to the Gulf.
6. **Broken ice-cream machines:** search for "ice-cream" and press the frame icon to fly there.
7. **Search for "price"** and press "Show all": fuel, supercharger and subscription prices.
8. **Everything:** all layers at once. Press **Highlights** to return.
9. Close with the [Source catalogue](../sources.md): every layer links to its repository.

## Good to know

- Data is collected every day by the [Daily workflow](../features/daily-workflow.md), from 03:17 UTC on. GitHub may start
  scheduled runs hours late. To refresh by hand: repository → Actions → "Collect and deploy" → "Run workflow".
- Some layers are naturally small or quiet (crocodiles, koalas, WHO outbreak news): their upstream repository has little data.
- The basemap loads from an external service, so the demo needs an internet connection.
