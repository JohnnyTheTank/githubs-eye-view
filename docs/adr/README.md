# Architecture Decision Records

Each ADR records one decision: the context, what we decided and what follows from it. Terms are defined in the
[Glossary](../GLOSSARY.md). New decisions get the next number; superseded ADRs stay and link to their successor.

| #                                                    | Decision                                                 | Status   |
| ---------------------------------------------------- | -------------------------------------------------------- | -------- |
| [0001](0001-git-scraping-repositories-as-sources.md) | Use git-scraping repositories on GitHub as data sources  | Accepted |
| [0002](0002-daily-collection-in-github-actions.md)   | Collect daily in GitHub Actions and commit the result    | Accepted |
| [0003](0003-maplibre-globe-and-openfreemap.md)       | MapLibre GL globe with the OpenFreeMap dark basemap      | Accepted |
| [0004](0004-one-file-per-source.md)                  | One TypeScript file per source, discovered automatically | Accepted |
| [0005](0005-gazetteer-from-open-datasets.md)         | Build our own gazetteer from open datasets               | Accepted |
| [0006](0006-feature-cap-and-rounding.md)             | Cap features per layer and round coordinates             | Accepted |
| [0007](0007-failure-isolation.md)                    | Isolate failures per source and keep stale data          | Accepted |
| [0008](0008-privacy.md)                              | No private individuals on the map                        | Accepted |
| [0009](0009-github-pages-hosting.md)                 | Host on GitHub Pages                                     | Accepted |
| [0010](0010-stack.md)                                | TypeScript, Vite, Vitest and Biome                       | Accepted |
| [0011](0011-regions-as-points.md)                    | Show region-level data as region points                  | Accepted |
| [0012](0012-lazy-layer-loading.md)                   | Load layers lazily in the browser                        | Accepted |
| [0013](0013-leave-out-implausible-data.md)           | Leave out data that looks implausible                    | Accepted |
| [0014](0014-layer-data-on-the-site.md)               | Keep layer data on the published site, not in git        | Accepted |
| [0015](0015-compact-map-files.md)                    | Send compact map files and fetch details on click        | Accepted |
| [0016](0016-themes-in-the-layer-panel.md)            | Group layers by theme in the panel                       | Accepted |
| [0017](0017-merged-layers.md)                        | Merge sources that show the same thing into one layer    | Accepted |
| [0018](0018-use-unless-forbidden-in-writing.md)      | Use data unless reuse is forbidden in writing            | Accepted |
| [0019](0019-selection-in-the-url-hash.md)            | Keep the layer selection in the URL hash                 | Accepted |
| [0020](0020-name-github-s-eye-view.md)               | Call the project "GitHub's Eye View"                     | Accepted |
| [0021](0021-self-hosted-fonts.md)                    | Serve the fonts with the site                            | Accepted |
| [0022](0022-collect-on-schedule-deploy-on-push.md)   | Collect on a schedule, deploy on push                    | Accepted |
| [0023](0023-hold-back-collapsed-results.md)          | Hold back a result that has collapsed                    | Accepted |
| [0024](0024-sample-instead-of-truncate.md)           | Sample evenly at the feature cap                         | Accepted |
| [0025](0025-upstream-date.md)                        | Show when the upstream data last changed                 | Accepted |
| [0026](0026-recolour-the-basemap.md)                 | Recolour the OpenFreeMap basemap in the app              | Accepted |
| [0027](0027-embed-mode.md)                           | Embed mode is a query parameter of the same page         | Accepted |
| [0028](0028-first-seen.md)                           | Mark features as new by when they were first seen        | Accepted |
| [0029](0029-daily-archive.md)                        | Keep every day's data as a release asset                 | Accepted |
| [0030](0030-popups-of-past-days.md)                  | Popups of past days show name and value only             | Accepted |
| [0031](0031-tour-on-the-first-visit.md)              | The tour starts by itself on the first visit             | Accepted |
| [0032](0032-feature-keys.md)                         | Sources name their features, and daily samples stay put  | Accepted |
| [0033](0033-repository-settings.md)                  | Pull requests, linear history and pinned actions         | Accepted |
| [0034](0034-place-search-through-photon.md)          | Place search through Photon                              | Accepted |
| [0035](0035-collector-safeguards.md)                 | Collector safeguards from the December 2026 audit        | Accepted |
| [0036](0036-osint-positioning.md)                    | Present the project as OSINT, with a lens across themes  | Accepted |
| [0037](0037-area-filter.md)                          | Filter by area in the browser, over every layer          | Accepted |
| [0038](0038-toolbar-and-no-spin.md)                  | One toolbar top right, and no idle spin                  | Accepted |
| [0039](0039-webmcp-agent-tools.md)                   | Agent tools through WebMCP                               | Accepted |
| [0040](0040-colour-scheme.md)                        | A light colour scheme next to the dark one               | Accepted |
| [0041](0041-ui-languages.md)                         | The UI in eight languages, without a library             | Accepted |
| [0042](0042-resizable-panel.md)                      | A panel the visitor can make wider or narrower           | Accepted |
| [0043](0043-series-per-feature.md)                   | Show a feature's value over the last days in its popup   | Accepted |
| [0044](0044-unusual-today.md)                        | Unusual today, found at build time with the median       | Accepted |
| [0045](0045-hotspots.md)                             | Hotspots: where several themes light up on the same day  | Accepted |
| [0046](0046-feature-search.md)                       | Search feature titles through a sharded index            | Accepted |
| [0047](0047-static-layer-pages.md)                   | One static page per layer, written at build time         | Accepted |
| [0048](0048-atom-feeds.md)                           | Atom feeds of what is new, as static files               | Accepted |
| [0049](0049-end-to-end-smoke-tests.md)               | End-to-end smoke tests in a real browser                 | Accepted |
| [0050](0050-source-health-issue.md)                  | One issue for the sources that need attention            | Accepted |
| [0051](0051-list-view-and-keyboard-access.md)        | A list of what is in view, and the map for keyboards     | Accepted |
| [0052](0052-parquet-archive.md)                      | Offer the data archive as Parquet                        | Accepted |
| [0053](0053-no-tour-button.md)                       | No Tour button in the panel                              | Accepted |
| [0054](0054-several-start-times.md)                  | Several start times a day, one collection                | Accepted |
| [0055](0055-live-images-on-request.md)               | Live images from camera operators, loaded on request     | Accepted |
| [0056](0056-unusual-today-as-a-row.md)               | "Unusual today" is a row like a theme                    | Accepted |
