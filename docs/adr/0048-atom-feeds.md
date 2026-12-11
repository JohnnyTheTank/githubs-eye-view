# 0048: Atom feeds of what is new, as static files

- Status: Accepted
- Date: 2026-12-11

## Context

Analysts want to be told when something appears on a layer, without opening the map every day.
[What's new](../features/whats-new.md) already knows what appeared since yesterday ([ADR 0028](0028-first-seen.md),
[ADR 0032](0032-feature-keys.md)), but only in the browser. The site has no server, so a notification service, an
account or a mailing list are out ([ADR 0014](0014-layer-data-on-the-site.md)). Feed readers need only a static file.

## Decision

The build writes [Atom feeds](../GLOSSARY.md#atom-feed) next to the data, from the same merged layers and the same
[New](../GLOSSARY.md#new-feature) flags the map uses:

- `feed/<layer>.xml` for every layer that has data, with its new features; an empty feed on a quiet day, so the address
  never turns into a 404.
- `feed/new.xml` across the layers of the [OSINT](../GLOSSARY.md#lens) lens (`web/lib/lenses.ts`), at most 5 entries from
  each layer so one busy layer does not push out the others.
- At most 50 entries per feed, newest first (first seen, then event time).
- An entry's id is a hash of the layer, the source within a merged layer, and the [Feature key](../GLOSSARY.md#feature-key)
  or, without one, title and first position: the same things the [Collector](../GLOSSARY.md#collector) compares. A
  reader that fetches the feed again on the next day, while the feature is still within 36 hours, sees no duplicate.
  A feature that appears twice in a layer is one entry.
- An entry holds the title, the label, the event time, the layer and the source repository, a link to the item's own
  page if it is http or https, and a link to the map at its first position. It does not hold the `extra` fields of the
  popup.
- `updated` of the feed is the manifest's `generatedAt`; an entry's `published` and `updated` are its first-seen time,
  so an entry never looks changed.
- All text comes from outside. A pure function (`collector/lib/feed.ts`, tested in `test/feed.test.ts`) escapes every
  value, drops characters that XML forbids and the controls that reorder text on screen, and accepts only http and https
  addresses. `vite.config.ts` only reads the data and writes the files.
- `web/index.html` announces the overall feed (autodiscovery) and the panel footer links it. Per-layer feeds are not
  announced: there are 300 of them. They are listed in [Feeds](../features/feeds.md).

## Consequences

- Cost: 306 feeds, about 0.4 MB (0.1 MB compressed), against 460 MB for the site and its 1 GB limit
  ([ADR 0030](0030-popups-of-past-days.md)). Writing them adds well under a second to the build.
- The window is 36 hours, so a reader that polls less than every day or two misses entries. The feeds are a window on
  today's news, not an archive; the [Data archive](../features/archive.md) has everything.
- Nothing is new on the first day, in a dataset on the day it is added, or in live data (ships, flights), so those feeds
  stay empty. A feed can be empty for a layer that is never new.
- Feeds hold only what the popup already shows, so [ADR 0008](0008-privacy.md) applies as it does there.
  Sources keep private individuals out of the data, and the feeds add nothing that would put them back.
- GitHub Pages serves `.xml` as `application/xml`, not `application/atom+xml`. Readers detect Atom from the content.
- Feeds are in English. The page's UI languages do not apply to a file.
- The feed ids and the layer ids are public once subscribed to: renaming a layer breaks the subscription.
