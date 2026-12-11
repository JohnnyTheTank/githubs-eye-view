# 0004: One TypeScript file per source, discovered automatically

- Status: Accepted
- Date: 2026-12-11

## Context

More than 100 sources, written in parallel by several people or agents, must not step on each other.

## Decision

Each [Source](../GLOSSARY.md#source) is `collector/sources/<id>.ts` with a default export from `defineSource()`. The
[Collector](../GLOSSARY.md#collector) reads the folder with `readdir`; there is no registry. The `id` must equal the file
name; files starting with `_` are ignored.

## Consequences

- Adding or removing a source touches exactly one file (plus the regenerated [Source catalogue](../sources.md)).
- Shared logic lives in `collector/lib/`; a helper used by only one source stays in that source's file.
- `npm run collect -- --only <id>` runs a single source for development.
