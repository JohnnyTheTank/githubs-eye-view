# 0030: Popups of past days show name and value only

- Status: Accepted
- Date: 2026-12-11

## Context

The [Time slider](../GLOSSARY.md#time-slider) needs data for 13 past days on the site. Measured in December 2026 per day:
map files 6 MB, popup files 47 MB, popup files with name and value only 19 MB. GitHub Pages allows a site of 1 GB.

## Decision

Past days get popup files with `title`, `label`, `value` and the source within a merged layer. The popup adds the date
and the repository link. Tables and links to details are for the latest data.

## Consequences

- The site grows to about 460 MB with two weeks of history; full popups would need about 820 MB.
- Names and values grow with the data; if the site approaches the limit, fewer days are the next step.
- Everything left out is still in the [Data archive](../features/archive.md).
