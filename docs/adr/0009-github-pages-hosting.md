# 0009: Host on GitHub Pages

- Status: Accepted
- Date: 2026-12-11

## Context

The site is static: HTML, JS, CSS and the [Data directory](../GLOSSARY.md#data-directory). The repository is public.

## Decision

The [Daily workflow](../GLOSSARY.md#daily-workflow) builds with Vite and deploys `dist/` with `actions/deploy-pages`. Vite
uses `base: "./"` so the site works under `https://<user>.github.io/githubs-eye-view/`. The data folder is copied into
`dist/data` by a small Vite plugin, which also serves it at `/data` during development.

## Consequences

- Free hosting, deployed together with the data.
- Pages has a 1 GB site limit and soft bandwidth limits; the [Feature cap](../GLOSSARY.md#feature-cap) keeps us far below them.
