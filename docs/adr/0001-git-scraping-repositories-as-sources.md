# 0001: Use git-scraping repositories on GitHub as data sources

- Status: Accepted
- Date: 2026-12-11

## Context

"God's eye" world maps usually show the obvious live feeds: aircraft and ships. We want a map of less obvious, surprising
data, refreshed every day, without running our own scrapers or paying for APIs. Thousands of public GitHub repositories
practise [Git scraping](../GLOSSARY.md#git-scraping): a scheduled Action downloads a feed and commits it.

## Decision

Every [Source](../GLOSSARY.md#source) is a public GitHub repository that commits fresh data at least daily and whose data
has a location (coordinates or a place we can geocode). We read the files over [Raw URLs](../GLOSSARY.md#raw-url) and never
clone the repositories. The first version ships with more than 100 sources found by searching the `git-scraping`,
`flat-data` and `open-data` topics and checking each repository's last push and data file.

## Consequences

- No API keys, no scraping of third-party websites by us; the upstream repositories carry that load and responsibility.
- Sources can die or change their format at any time. We handle that with [failure isolation](0007-failure-isolation.md).
- Coverage is uneven (many US, UK and Australian sources) because that is where git scraping is most common.
- Attribution matters: every layer links to its repository, and the [Source catalogue](../sources.md) lists licences.
