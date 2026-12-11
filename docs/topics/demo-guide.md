# Demo guide

Live map: https://johnnythetank.github.io/githubs-eye-view/

## Before you start

- In a browser that has never opened the map the [Guided tour](../features/tour.md) starts by itself; end it with ×.
- Click **Highlights**: the browser remembers the last layer selection.
- Reload the page to get the current data.

## A five-minute tour

The "Take the tour" button on the map does a shorter version of this by itself ([Guided tour](../features/tour.md)). The
steps below are for presenting it yourself.

1. **Open the map** and let the [Globe](../GLOSSARY.md#globe) spin. One sentence: "This is open-source intelligence from
   GitHub repositories that scrape the world every day: airspace, shipping and conflicts, but also bears and broken
   ice-cream machines."
2. **OSINT:** press **OSINT**: airspace, shipping, conflict, sanctions, internet and outage layers together.
3. **Themes:** in the [Layer panel](../GLOSSARY.md#layer-panel) press "Show" next to _Flights & airspace_, then
   _Ships & seaways_, then _Wildlife_.
4. **Bears in Japan:** https://johnnythetank.github.io/githubs-eye-view/#view=5/38/139&layers=bear-sightings and click a
   dot. Show the link to the repository in the popup.
5. **GPS jamming** (the red squares): https://johnnythetank.github.io/githubs-eye-view/#view=4.2/32/45&layers=gps-jamming, from
   Eastern Europe to the Gulf.
6. **Broken ice-cream machines:** search for "ice-cream" and press ⌖ to fly there.
7. **Search for "price"** and press "Show all": fuel, supercharger and subscription prices.
8. **Everything:** all layers at once. Press **Highlights** to return.
9. Close with the [Source catalogue](../sources.md): every layer links to its repository.

Links with a zoom above 4 do not spin, so they stay where you put them.

## Good to know

- Data is collected every day at 05:00 UTC by the [Daily workflow](../features/daily-workflow.md). GitHub may start
  scheduled runs late. To refresh by hand: repository → Actions → "Collect and deploy" → "Run workflow".
- Some layers are naturally small or quiet (crocodiles, koalas, WHO outbreak news): their upstream repository has little data.
- The basemap loads from an external service, so the demo needs an internet connection.
