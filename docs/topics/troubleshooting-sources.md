# Troubleshooting sources

1. Look up the layer in `data/manifest.json`: `status`, `error`, `updatedAt`, `failingSince`, `upstreamAt`. The
   [Run report](../GLOSSARY.md#run-report) of the latest run lists all failures. Sources that fail for 3 days, are empty
   for 7 or have not changed upstream for longer than their [Cadence](../GLOSSARY.md#cadence) allows
   ([Source health](../GLOSSARY.md#source-health)) are in the issue "Sources needing attention" (label `source-health`),
   which `npm run report -- --issues --dry-run` previews. Start there.
2. Run it alone: `GITHUB_TOKEN=$(gh auth token) npm run collect -- --only <id>`.
3. Typical causes:
   - **HTTP 404:** the upstream file was renamed or moved. Check the repository tree:
     `gh api repos/OWNER/REPO/git/trees/HEAD?recursive=1 --jq '.tree[].path'`.
     If the data is now in a SQLite database, read it with `querySqlite()` (`collector/lib/sqlite.ts`).
   - **Timeout or size limit:** the file grew. Raise `maxBytes`, or read only the tail (`tailCsv`).
   - **0 features:** the format changed, or the upstream has nothing today (for example no open shelters). An empty result
     is `status: "empty"`, not an error.
   - **Status `held`:** the source returned less than a tenth of what it had. Check the upstream file; if the small result
     is right, run it with `--only` to take it at once ([ADR 0023](../adr/0023-hold-back-collapsed-results.md)).
   - **Points in the wrong place:** latitude and longitude swapped (GeoJSON is `[lon, lat]`), or projected coordinates
     (use `mercatorToLonLat`).
   - **Stale, but the data is right:** a reference list (beacons, ferry routes) does not change. Set `cadence: "static"`
     (or `yearly`) in its `defineSource()`; it stays out of the issue until it fails or goes empty.
   - **Stale, but the repository gets commits every day:** the source may read an abandoned branch. Compare the default
     branch (`gh api repos/OWNER/REPO --jq .default_branch`) with the one in `ctx.raw()`.
   - **Stale, and the repository commits only changes:** if its own log or health file says that it still checks, the data
     is right. Set the `cadence` to how often the publisher changes it.
   - **The repository works, its publisher does not:** the workflow runs (`gh run list -R OWNER/REPO`), but its log shows
     timeouts, refused logins or the same data for days. Leave the source; it recovers with the publisher.
   - **Empty, and that is right:** nothing to show at the moment (no sightings). Leave it; the issue names it, you decide.
4. If the upstream repository is dead (no push for weeks, deleted, or its owner switched the schedule off), delete the
   source file, its id in `collector/lib/groups.ts` or its texts in `web/public/i18n/*.json`, regenerate the catalogue
   and note it in the commit message. The issue ticks the source off by itself once it is gone.
