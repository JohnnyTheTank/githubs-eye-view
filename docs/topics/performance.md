# Performance

How the map stays fast with hundreds of layers, and what to watch when changing it.

## What is downloaded

| Moment       | Data (parsed / compressed) | What                                                 |
| ------------ | -------------------------- | ---------------------------------------------------- |
| First view   | 0.6 MB / about 0.22 MB     | [Manifest](../GLOSSARY.md#manifest) and start layers |
| "Everything" | 5.6 MB / 1.9 MB            | all [Map files](../GLOSSARY.md#map-file)             |
| Click        | a few KB                   | one [Detail chunk](../GLOSSARY.md#detail-chunk)      |
| Searching    | 1 kB, then 13–83 kB        | [Search index](../GLOSSARY.md#search-index)          |

Measured on 2026-12-11 with 538 datasets in 299 layers and 246 000 features. Program code adds about 0.49 MB compressed (mostly MapLibre),
plus the basemap tiles.

[Past days](../features/time-slider.md) are downloaded only when someone picks one: a day's map files like today's, popup
files on click. On the site a day takes about 25 MB; GitHub Pages allows 1 GB in all.

The [Series](../GLOSSARY.md#series) for the popups add files per layer: 18 MB (6 MB compressed) for 13 past days in the
worst case, fetched on a click and only for the clicked chunk of 250 features.

The [Search index](../GLOSSARY.md#search-index) is 22 MB (8 MB compressed) on the site in 512 files. It is part of no
budget because nothing in it is fetched before someone opens "Find a thing" ([ADR 0046](../adr/0046-feature-search.md)).
Keep it that way: never fetch it at start, and keep a file below about 100 kB compressed.

[Layer pages](../features/layer-pages.md) add about 2.4 MB (300 pages of 5 kB) and are not part of the size budget below.

## Size budget

`npm run size` (after `npm run build`) compares gzip sizes with fixed [budgets](../GLOSSARY.md#size-budget) in
`scripts/size-budget.ts`. The first view is about 15 % above what was measured on 2026-12-11; the code budget has some
room above its measurement (see below):

| What                                                                                                     | Measured | Budget | Over budget                            |
| -------------------------------------------------------------------------------------------------------- | -------- | ------ | -------------------------------------- |
| Program code: all JavaScript and CSS (fonts are fetched only as needed)                                  | 562 kB   | 580 kB | the pull request check fails           |
| First view data: the layer catalogue and the [Map files](../GLOSSARY.md#map-file) of the featured layers | 231 kB   | 255 kB | a warning on the daily and deploy runs |

Data grows by itself, so it warns instead of holding back the daily update. Raise a budget only together with the reason
in the commit message.

The code budget was raised from 560 to 580 kB on 2026-12-11. Nine features (feeds, layer pages, hotspots, unusual today,
series per feature, feature search, the list view and others) were merged together; each fitted under 560 kB alone, but
all of them together measured 562 kB. The first view budget stays at 255 kB.

## Rendering

Measured with Chrome on an Apple M1 Pro with everything on: loaded in 2.3 s, 60 frames per second. With the processor slowed
four times (measured with 293 datasets): 10 s, 48 frames per second.

## Rules

- Keep [Featured layers](../GLOSSARY.md#featured-layers) small: they are what every visitor downloads.
- Code that only some visitors need is loaded on demand: the [Agent tools](../GLOSSARY.md#agent-tool) are a separate
  chunk fetched only in browsers with WebMCP (it still counts toward the program code budget).
- Map files carry no text. Anything a popup needs belongs in the properties and reaches the browser through detail chunks.
- At most six downloads run at once. Glow halos are hidden above 60 layers.
- The panel updates once per frame and changes existing rows instead of rebuilding them.
