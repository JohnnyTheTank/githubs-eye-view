# Troubleshooting sources

1. Look up the layer in `data/manifest.json`: `status`, `error`, `updatedAt`, `failingSince`, `upstreamAt`. The
   [Run report](../GLOSSARY.md#run-report) of the latest run lists all failures; a source failing for 3 days has an issue.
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
4. If the upstream repository is dead (no push for weeks), delete the source file, regenerate the catalogue and note it
   in the commit message.
