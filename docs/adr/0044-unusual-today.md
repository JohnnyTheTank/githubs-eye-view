# 0044: Unusual today, found at build time with the median

- Status: Accepted; where it stands changed by [0056](0056-unusual-today-as-a-row.md)
- Date: 2026-12-11

## Context

The [Data archive](../GLOSSARY.md#data-archive) keeps 13 past days next to today's data ([ADR 0029](0029-daily-archive.md)),
and the build already reads every layer of every day to write the [Time slider](../GLOSSARY.md#time-slider)'s map
files. So the site can say something the layers alone cannot: which of them look different from the days before.
Hundreds of layers with different sizes, rhythms and noise need one test that works for all of them, and a visitor
should never be sent to a layer because of a wobble.

## Decision

- **When:** at build time, in the step that already reads every layer for every day (`vite.config.ts`). The result is
  `data/unusual.json` (`UnusualFile` in `collector/lib/unusual.ts`): the day, how many past days there were, and at
  most 12 items. A site without past days gets the file with an empty list, so the browser has an answer instead of a
  404, and hides the section.
- **What is compared,** per layer, as the [Merged layer](../GLOSSARY.md#merged-layer) the visitor sees: the number of
  [Features](../GLOSSARY.md#feature) and, where at least half of them carry a numeric `value`, the mean of the values.
  Each is compared with the same number on every past day on which the layer had data. A day without data stays out
  of the baseline, so a layer that is new, or whose source was down for a day, is not measured against zero.
- **Robust measure:** the median and the median absolute deviation (MAD, scaled by 1.4826 to match a standard
  deviation). A mean and standard deviation would let one odd day among 13 widen "usual" until nothing stands out.
- **Clear outlier:** all of these hold.
  - At least 7 past days with data.
  - The robust score is 4 or more in either direction. The spread is never taken below 10 % of the median, so a layer
    that hardly ever changes is not flagged for a small step.
  - The factor to the median is at least 1.5 or at most 2/3.
  - For counts, the difference is at least 10 features, so a small layer does not flag for a handful of dots.
  - The layer has data today (a layer without cannot be shown) and a median above zero.
- **One entry per layer:** the signal with the higher score. The list is sorted by how far the factor is from 1
  (more or less alike), so a layer that halved ranks with one that doubled.
- **Where:** a section "Unusual today" in the [Layer panel](../GLOSSARY.md#layer-panel), above the themes and hidden
  while searching. A click turns the layer on, goes to today's data and flies to it.

## Consequences

- **Layers only.** Features carry no country or region, so there is no per-region comparison. A grid of cells would
  have to invent names for the cells and would multiply the noise; it is left for a later decision.
- **Weekly rhythms** are not modelled. A layer that is quiet on Sundays can flag on a Sunday; the factor and the
  minimum difference keep that rare, and the list says what was seen, not why.
- **Slow trends** do not flag: a layer that grows a little every day stays close to the median of 13 days.
- The list is only as good as the archive. While the archive is young, few layers have 7 days; the list grows by itself.
- The thresholds are constants in `collector/lib/unusual.ts` with tests; changing them needs no change in the page.
