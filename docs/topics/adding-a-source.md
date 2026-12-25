# Adding a source

A [Source](../GLOSSARY.md#source) is one GitHub repository whose data we turn into one [Layer](../GLOSSARY.md#layer).
Each source lives in its own file: `collector/sources/<id>.ts`. The [Collector](../GLOSSARY.md#collector) picks up every
file in that folder automatically, so there is no registry to edit.

## Checklist

1. Find a repository that commits fresh data at least daily (see [Git scraping](../GLOSSARY.md#git-scraping)).
   Check `gh api repos/OWNER/REPO --jq .pushed_at` and open the data file to confirm it has a location.
2. Create `collector/sources/<id>.ts`. The `id` is kebab-case and must equal the file name.
3. Export `defineSource({...})` as default. Fill in:
   - `name`: short English title shown in the layer panel.
   - `repo`: `owner/repo`.
   - `category`: `nature`, `transport`, `infrastructure` or `society` (see [Category](../GLOSSARY.md#category)).
   - `theme`: the group in the layer panel, one of the keys in `collector/lib/themes.ts` (see [Theme](../GLOSSARY.md#theme)).
   - `description`: one English sentence saying what a dot means.
   - `unit`: what `value` measures (optional).
   - `color`: a hex colour that stands out on a dark globe.
   - `style`: `point` (default), `heat`, `line` or `fill` (see [Style](../GLOSSARY.md#style)).
   - `license`: the terms of the **data**, not just the repo's licence file. Read the README and any data licence or
     notice: where they state terms or a credit for the data, put those first and the repo's licence second, e.g.
     `"CC BY 4.0, source: …; code MIT"`. If nothing is said about the data, use the repo's SPDX id, or `unspecified` when
     the repo has no licence file. Don't guess terms. See [Licences and attribution](licences-and-attribution.md).
   - `cadence`: how often the upstream changes: `daily`, `weekly`, `monthly`, `yearly`, or `static` for a reference list
     that is right although it never changes (optional; 30 days apply without it, see [Cadence](../GLOSSARY.md#cadence)).
   - `collect(ctx)`: downloads and returns an array of [Features](../GLOSSARY.md#feature).
4. Run it on its own: `npm run collect -- --only <id>` and check `data/<id>.geojson`: the points must land in the right place.
5. If a layer for the same kind of thing exists, add the id to its group in `collector/lib/groups.ts`; if a second source
   of a kind appears, create the group ([Merged layer](../GLOSSARY.md#merged-layer)). A new group, like a new theme,
   needs its name and description in every catalogue but English in `web/i18n/` (the
   [UI language](../GLOSSARY.md#ui-language)); `npm test` fails until it has them.
6. Run `npm run docs:sources` to refresh [the source catalogue](../sources.md).

## Writing `collect`

```ts
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "usgs-earthquakes",
  name: "Earthquakes M2.5+ (USGS)",
  repo: "simonw/usgs-scraper",
  category: "nature",
  theme: "hazards",
  description: "Every magnitude 2.5+ earthquake worldwide in the past day.",
  unit: "magnitude",
  color: "#ff6b3d",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "usgs.json"));
    return compact(
      fc.features.map((f: any) =>
        point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: f.properties.place,
          value: f.properties.mag,
          label: `M${f.properties.mag}`,
          time: new Date(f.properties.time).toISOString(),
          url: f.properties.url,
        }),
      ),
    );
  },
});
```

Tools on `ctx` (see `collector/lib/define.ts`):

| Tool                                               | Use                                                                                                                               |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `ctx.raw(repo, branch, path)`                      | Builds the `raw.githubusercontent.com` URL.                                                                                       |
| `ctx.json(url)`, `ctx.text(url)`, `ctx.bytes(url)` | Downloads with retries and a size limit.                                                                                          |
| `ctx.listDir(repo, branch, dir)`                   | Lists a folder through the GitHub API, for files whose names contain a date. Folders with 1,000 or more files are listed in full. |
| `ctx.gaz`                                          | The [Gazetteer](../GLOSSARY.md#gazetteer): countries, US states and counties, airports, cities, free-text places.                 |

Helpers: `point()`, `num()`, `pick()`, `compact()`, `imageUrl()` in `collector/lib/define.ts`; `parseCsv()`, `tailCsv()`, `parseNdjson()` in
`collector/lib/csv.ts`; `mercatorToLonLat()`, `decodePolyline()`, `geohashCenter()`, `packedDegMin()`, `ringCentroid()`, `sampleByKey()` in
`collector/lib/geo.ts`; `querySqlite()` in `collector/lib/sqlite.ts`.

Shared readers (`collector/sources/_*.ts`) are tested in `test/helpers/` with shortened real files in `test/fixtures/`
and the fake context in `test/fake-context.ts`. Add a test when you add a helper.

## Rules

- **Fresh data only.** For history files keep the latest snapshot or the last few days. The collector keeps at most 8 000
  features per source ([Feature cap](../GLOSSARY.md#feature-cap)), taken as an
  [Even sample](../GLOSSARY.md#even-sample). If your list is ordered by importance (newest or strongest first), cut it
  to `MAX_FEATURES` yourself.
- **Same things, same names.** When a title or position can change between runs (grid aggregates, renamed or nudged
  places), set `key` ([Feature key](../GLOSSARY.md#feature-key)), or [What's new](../features/whats-new.md) shows them as
  new. If you sample, use `sampleByKey` from `collector/lib/geo.ts` so that the choice stays the same from day to day.
- **Read through `ctx`.** Build addresses with `ctx.raw()` or `ctx.listDir()`: that is how the collector learns the
  [Upstream date](../GLOSSARY.md#upstream-date). A shared download cache must still call `ctx.raw()` in every source.
- **Cameras.** If the operator replaces a still picture under a fixed https address, set `image: imageUrl(...)`
  ([Live image](../GLOSSARY.md#live-image)). First check a dozen addresses per provider: they must answer with a picture,
  and `Last-Modified` should be less than a day old. An upstream list that calls a camera "working" often only checked that
  something arrives. Leave out providers whose pictures are frozen, cameras that guard something, and bare IP addresses.
- **OSINT lens.** If the source is about airspace, shipping, conflicts, sanctions, the internet or crises, consider adding
  it (or its merged layer) to the [Lens](../GLOSSARY.md#lens) in `web/lib/lenses.ts`.
- **No private individuals.** Drop names of people, user handles and exact home addresses. Aggregate when the data is about
  people (see [ADR 0008](../adr/0008-privacy.md)).
- **Regions become points.** Data per country, state or county is placed at the region's centre with `value` driving the size
  ([Region point](../GLOSSARY.md#region-point)).
- **Small fixed station lists** may be hard-coded in the source file, with a comment saying where the coordinates come from.
- **Fail loudly.** Throw when the file format is not what you expect; the collector isolates the error and keeps the last good
  data ([Stale](../GLOSSARY.md#stale)).
