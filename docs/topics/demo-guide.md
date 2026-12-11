# Demo guide

Live map: https://johnnythetank.github.io/githubs-eye/

## Before you start

- Click **Highlights**: the browser remembers the last layer selection.
- Close and reopen the tab (or reload) to get the current data.

## A five-minute tour

1. **Open the map** and let the [Globe](../GLOSSARY.md#globe) spin. One sentence: "Everything here comes from GitHub
   repositories that scrape the world every day: flights and ships, but also bears and broken ice-cream machines."
2. **Flights and ships:** the curved lines are paths airliners actually flew in one day; the dots at sea are cargo ships,
   cruise ships and ferries. The category "Planes, ships & transport" holds the rest (search for "NOTAM" or "rocket").
3. **Bears in Japan:** https://johnnythetank.github.io/githubs-eye/#view=5/38/139 and click a bear dot. Show the link to the
   repository in the popup.
4. **GPS jamming** (the red squares): https://johnnythetank.github.io/githubs-eye/#view=4.2/32/45, from Eastern Europe to
   the Gulf.
5. **Broken ice-cream machines:** https://johnnythetank.github.io/githubs-eye/#view=4.2/39/-96, then search the
   [Layer panel](../GLOSSARY.md#layer-panel) for "ice-cream".
6. **Search for "price"**, press "show all" in a category: fuel, supercharger and subscription prices.
7. **All:** everything at once (give it half a minute). Press **Highlights** to return.
8. Close with the [Source catalogue](../sources.md): every layer links to its repository.

Links with a zoom above 4 do not spin, so they stay where you put them.

## Good to know

- Data is collected every day at 05:00 UTC by the [Daily workflow](../features/daily-workflow.md). GitHub may start
  scheduled runs late. To refresh by hand: repository → Actions → "Collect and deploy" → "Run workflow".
- Some layers are naturally small or quiet (crocodiles, koalas, WHO outbreak news): their upstream repository has little data.
- The basemap and fonts load from external services, so the demo needs an internet connection.
