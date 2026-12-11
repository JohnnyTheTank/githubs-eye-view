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
   - **Timeout or size limit:** the file grew. Raise `maxBytes`, or read only the tail (`tailCsv`).
   - **0 features:** the format changed, or the upstream has nothing today (for example no open shelters). An empty result
     is `status: "empty"`, not an error.
   - **Status `held`:** the source returned less than a tenth of what it had. Check the upstream file; if the small result
     is right, run it with `--only` to take it at once ([ADR 0023](../adr/0023-hold-back-collapsed-results.md)).
   - **Points in the wrong place:** latitude and longitude swapped (GeoJSON is `[lon, lat]`), or projected coordinates
     (use `mercatorToLonLat`).
   - **Stale, but the data is right:** a reference list (beacons, ferry routes) does not change. Set `cadence: "static"`
     (or `yearly`) in its `defineSource()`; it stays out of the issue until it fails or goes empty.
   - **Empty, and that is right:** nothing to show at the moment (no sightings). Leave it; the issue names it, you decide.
4. If the upstream repository is dead (no push for weeks), delete the source file, regenerate the catalogue and note it
   in the commit message. The issue ticks the source off by itself once it is gone.
