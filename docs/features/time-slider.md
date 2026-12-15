# Time slider

**What:** a slider under the [Globe](../GLOSSARY.md#globe) shows the layers as they were on one of the last 13 days.

- The right end is the latest data and names its day, for example "Latest · 12 Dec". That day becomes a step of its own
  once the next day has been collected.
- ▶ plays from the picked day to the latest data; from the oldest day when the latest is on screen.
- The layers, their counts and the size key follow the day. A layer without data that day is empty.
- The link keeps the day as `day=2026-12-01` ([Share links](sharing.md)). A day older than two weeks shows the latest
  data.
- Popups of past days show name, value, date and repository only ([ADR 0030](../adr/0030-popups-of-past-days.md)).
- "What's new" and the [Guided tour](tour.md) show the latest data; ending the tour returns to the day.
- The slider appears once the site has past days, hides behind the open panel on phones and is not shown in
  [Embed mode](embed.md), where `day=` still works.

**Data:** from the [Data archive](archive.md). Past days use today's layers and merge rules.

**Code:** `web/timeline.ts`, `web/layers.ts` (`setDay`), `vite.config.ts` (`writeHistory`).
