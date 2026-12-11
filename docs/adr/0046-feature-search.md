# 0046: Search the titles of every feature, through a sharded index fetched on demand

- Status: Accepted
- Date: 2026-12-11

## Context

The panel search finds [Layers](../GLOSSARY.md#layer); nothing finds a thing: a ship, an airport, a town. The titles
live in the [Detail chunks](../GLOSSARY.md#detail-chunk), 250 features each, and are fetched on click only
([ADR 0015](0015-compact-map-files.md)). Fetching them all would cost 49 MB, and the
[Size budget](../GLOSSARY.md#size-budget) for the first view must not grow.

On 2026-12-11 there were about 242 000 features, 199 000 of them with a title worth searching, 5.9 MB of title text.

## Decision

- **Index only titles** ([Feature properties](../GLOSSARY.md#feature-properties) `title`), never `extra`, links or
  values: what the popup already shows as heading, and nothing the
  [privacy rule](0008-privacy.md) kept out of it.
- **Written at build time** in `vite.config.ts` (`writeSearch`), from the same merged features as the map and detail
  files, so an index entry's number is the feature's index into its detail chunks. Served on request in development.
  Pure logic in `web/lib/search.ts`, shared by the build and the page.
- **Words, not substrings.** Titles are folded (lower case, no accents) and cut into words. A title is filed under the
  first two characters of each of its words; a query needs every word to start a word of the title, and picks its file by
  its longest word. A word may also match inside a word, ranked last.
- **Files are buckets.** A key goes to one of 512 files by a hash (`bucketOf`), so small keys share a file and no file
  is a crowd; a two-letter start that more than 700 titles share ("ca", "co") is split by a third letter, listed in
  `search/index.json`. A query fetches one bucket: median 13 kB, at most 83 kB compressed on 2026-12-11. The whole index
  is 22 MB (8 MB compressed) of the site; every title sits in about four files, one per word.
- **Words that name a layer are left out.** In a layer of 50 titles or more, a word that a quarter of its titles have
  ("sidewalk", "sighting", "Tesla Supercharger") says what the layer is, not which thing: the
  [Layer search](../features/layer-panel.md) finds those. A title made of nothing but such words is kept whole. Words of
  one letter and numbers of two digits are left out as well, and a title repeated in one layer is kept three times.
  Without these rules the index was 27 MB / 9.7 MB in 7 700 files.
- **Fetched on use.** Nothing is requested until someone opens the "Find a thing" mode of the panel; then
  `search/index.json` (about 1 kB), and one bucket per query, after a typing pause of 180 ms. The program code grows by
  about 4 kB compressed, including the texts in all eight languages; the first view data not at all.
- **Ranking** (`rank`): the whole title, a title that starts with the query, every word starting a word of the title,
  then the rest; shorter titles first. At most 30 results, and one layer takes at most 8 of them before the others get
  theirs; "showing 30 of N" says there are more.
- **Picking** switches the layer on, ends a past day, [What's new](../features/whats-new.md) and
  [Only what's here](../features/area-filter.md) (the index knows the latest data, everywhere), flies there and opens
  the popup, as "Surprise me" does.
- **Agent tool** `search_things` ([Agent tools](../features/agent-tools.md)) returns the same matches as layer, index
  and title for `open_feature`.

## Consequences

- Searching works on the latest data only, not on [Past days](../features/time-slider.md).
- Not found: a word in the middle of a word ("rdam" for "Rotterdam" matches only where another word of the query picks
  the file), the common words of a layer, and the inside of a script without spaces: Chinese and Japanese titles are
  one word each and match from their start.
- A one-letter query, and two letters of a crowded start ("ca"), wait for another letter.
- The index grows with the data: raise the bucket count or lower `SPLIT_AT` when a file passes about 100 kB compressed.
- The build reads every layer once more for the titles; it stays within seconds.
