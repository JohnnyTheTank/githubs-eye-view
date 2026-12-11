# 0021: Serve the fonts with the site

- Status: Accepted
- Date: 2026-12-11

## Context

The page loaded Space Grotesk and JetBrains Mono from Google Fonts, which sends every visitor's IP address to Google
before they have done anything, and makes the first view depend on a second service.

## Decision

The fonts come from the Fontsource npm packages and are bundled by the build.

## Consequences

- No request to Google. The basemap (OpenFreeMap) is the one external service left.
- Font updates arrive as npm updates.
- The fonts' licence (SIL OFL 1.1) is named in [Licences and attribution](../topics/licences-and-attribution.md).
