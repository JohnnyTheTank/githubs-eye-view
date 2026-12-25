# Unusual today

**What:** a row above the themes of the [Layer panel](layer-panel.md) gathers the layers that look different today from
the days before ([ADR 0044](../adr/0044-unusual-today.md)). It works like a theme's row
([ADR 0056](../adr/0056-unusual-today-as-a-row.md)).

- **Closed at the start:** the row shows how many layers it holds, or how many of them are on the map ("3/12"). A click on
  the name unfolds the list, another one closes it.
- **"Show"** puts exactly these layers on the map, with today's data, and ends "What's new" and the
  [Area filter](../GLOSSARY.md#area-filter). Once all of them are on, the button reads "Hide" and takes just them off.
- Each entry shows the layer, what is unusual and the numbers: "3.2× as many things as usual", "Only 33 % of the usual
  number of things" or "Values 2× higher than usual" (the mean of the values), and "340 today, usually 106".
- **Click an entry** to turn the layer on, switch to today's data (whatever day the [Time slider](time-slider.md) shows), end
  "What's new" and fly to the layer.
- The list holds at most 12 layers, those furthest from usual first, more or fewer alike.
- **How:** today's feature count, and the mean of the values where the layer has them, against the median of the past
  days on which the layer had data. A layer is listed only for a clear outlier: at least 7 past days, a robust score
  of 4 or more (median and MAD), at least half as much again or at most two thirds, and for counts at least 10
  features of difference. The details and why are in the ADR.
- **Hidden** while the site has no past days or none of the layers has enough of them, while a search is open and in
  [Find a thing](feature-search.md).
- Not covered: regions (features carry no country), weekly rhythms and slow trends.

**Data:** `data/unusual.json`, written by the build from the [Data archive](archive.md) (the last 13 days) and today's
data; an empty list without past days. In development the dev server computes it on the first request, which reads
every layer of every day.

**Code:** `collector/lib/unusual.ts` (statistics), `vite.config.ts` (`writeUnusual`, `devUnusual`),
`web/unusual.ts` and `web/lib/unusual.ts` (row), texts `unusual.*` in `web/i18n/`; tests in `test/unusual.test.ts` and
`e2e/unusual.spec.ts`.
