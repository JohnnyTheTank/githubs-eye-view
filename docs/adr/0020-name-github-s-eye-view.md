# 0020: Call the project "GitHub's Eye View"

- Status: Accepted
- Date: 2026-12-11

## Context

The project was called "GitHub's Eye". The README's tagline already calls the map a "god's eye view" of the world;
the new name follows it.

## Decision

The display name is **GitHub's Eye View**: page title, header, README, `package.json` description and the docs.

The slug follows it: the repository is `JohnnyTheTank/githubs-eye-view`, the site is at
`https://johnnythetank.github.io/githubs-eye-view/`, and the npm package name and the collector's user agent use
`githubs-eye-view`.

The browser storage key stays `githubs-eye:layers:v2`. Old and new address share the origin
`johnnythetank.github.io`, so a visitor's saved layer selection carries over.

## Consequences

- GitHub redirects the old repository address (web, `git clone`, API) to the new one.
- GitHub does **not** redirect the old Pages address: links to `johnnythetank.github.io/githubs-eye/`, including
  [Share links](../GLOSSARY.md#share-link) made before the rename, now end in a 404.
- The internal Vite plugin name `githubs-eye-data` is not visible anywhere and stays.
