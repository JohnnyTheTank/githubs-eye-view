# Feeds

**What:** [Atom feeds](../GLOSSARY.md#atom-feed) of what is [New](../GLOSSARY.md#new-feature), so a feed reader tells you
when something appears. Static files, no account, no key ([ADR 0048](../adr/0048-atom-feeds.md)).

| Feed                                                                | Holds                                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `https://johnnythetank.github.io/githubs-eye-view/feed/new.xml`     | New features of the layers of the OSINT [Lens](../GLOSSARY.md#lens) |
| `https://johnnythetank.github.io/githubs-eye-view/feed/<layer>.xml` | New features of one layer, e.g. `feed/gps-jamming.xml`              |

The layer id is the one in the [Share link](sharing.md) (`layers=…`) and in `data/layers.json`.

- **Entries:** the title, the label, the event time, the layer and the repository the data came from. The title links the
  item's own page when it has one (http or https only); "On the map" links the map at the item's place, in its layer.
  Without an own page, the map is the entry's link. The `extra` fields of the popup are not included.
- **Order and size:** newest first (when the collector first saw it, then the event time), at most 50 entries per feed. In
  `new.xml` one layer fills at most 5, so a busy layer does not push out the others.
- **Window:** what is new is what was first seen in the last 36 hours, so a feed shows about a day's news. Poll at least
  every day; for older data use the [Data archive](archive.md).
- **No duplicates:** an entry's id comes from the layer, the source, and the [Feature key](../GLOSSARY.md#feature-key)
  or title and position, so a reader shows a feature once while it stays in the window.
- **Empty feeds:** every layer with data has a feed. It is empty when nothing is new, on the day a source is added, and
  always for live data such as ships and flights ([What's new](whats-new.md)).
- **Updated:** `updated` of a feed is the time of the collection run; an entry's time is when it was first seen.
- **Language:** English only.
- **Finding them:** the page announces `new.xml` to feed readers and browsers, and the panel footer links it ("Atom feed").
  Per-layer feeds are not announced; build the address from the layer id.

```bash
curl -s https://johnnythetank.github.io/githubs-eye-view/feed/new.xml
```

GitHub Pages serves the files as `application/xml`; readers recognise Atom by its content.

**Code:** `collector/lib/feed.ts` (pure: entries, escaping, ordering), `vite.config.ts` (`writeFeeds`, run after
`writeCompact`), `web/index.html` (autodiscovery link and footer link), `test/feed.test.ts`.
