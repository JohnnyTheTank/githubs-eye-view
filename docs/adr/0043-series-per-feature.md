# 0043: Show a feature's value over the last days in its popup

- Status: Accepted
- Date: 2026-12-11

## Context

Every day is archived ([ADR 0029](0029-daily-archive.md)) and a source can name its features
([ADR 0032](0032-feature-keys.md)), so the same station, gauge or sensor can be followed from day to day. Popups showed
only today's value, and popups of past days only name and value ([ADR 0030](0030-popups-of-past-days.md)): a visitor
could not tell whether 3.1 m is high for this river, or whether a price just jumped.

## Decision

- At build time, every feature of today's layer is looked up on each past day: by its
  [Feature key](../GLOSSARY.md#feature-key), else by title and first position, as [First seen](../GLOSSARY.md#first-seen)
  does. A name that occurs more than once in a day is not used, because it cannot tell features apart.
- A feature gets a [Series](../GLOSSARY.md#series) if it has a value on at least two days and the value is not the same
  on all of them. Values keep four significant digits.
- The series are written next to the [Detail chunks](../GLOSSARY.md#detail-chunk), with the same numbering:
  `data/series/<layer>/<n>.json` holds `d` (the days, today last) and `s` (feature index → one value per day).
  `data/series/index.json` lists which chunks exist per layer, so the page asks only for files that are there.
- The popup shows the line after it has shown the details; it does not wait for it. Days sit where they are in time, a
  day without a value breaks the line. Below it: the number of days, the lowest and the highest value.
- Popups of past days show no series.

## Consequences

- Layers whose features are different things every day (earthquakes, fires) get a series only where the same item comes
  back. Layers of stations and sensors get lines for most features.
- Measured with a worst-case history (13 past days, every valued feature changed on every day): 959 files, 18 MB, 6 MB
  compressed, on a site of about 460 MB ([ADR 0030](0030-popups-of-past-days.md)). Real data changes less, and a series
  is left out when a value does not change.
- The build reads every layer of every past day a second time (about 30 s more on 13 days).
- A feature that is renamed and moves on the same day starts a new series. A source that gives keys avoids that.
- Without past days, `data/series/index.json` is empty and no popup shows a line.
- Only `value` is followed; the table in the popup stays as it is today.
