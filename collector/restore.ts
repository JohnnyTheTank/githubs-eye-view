/**
 * Downloads the layer files of the published site into data/, so that a collection run can keep
 * the last good data for sources that fail (ADR 0014), and so that local development can start
 * without collecting.
 *
 *   npm run restore                        # layer files only
 *   npm run restore -- --manifest          # also take over the published manifest (workflows, ADR 0022)
 *   npm run restore -- --strict            # fail instead of losing layers: for deploys without a full collection
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchBytes, fetchJson, HttpError } from "./lib/fetch.ts";
import { loadSources, type Manifest } from "./run.ts";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const SITE = (process.env.SITE_URL ?? "https://johnnythetank.github.io/githubs-eye-view").replace(/\/$/, "");

const args = new Set(process.argv.slice(2));
const strict = args.has("--strict");

mkdirSync(DATA_DIR, { recursive: true });
let manifest: Manifest;
try {
  manifest = await fetchJson<Manifest>(`${SITE}/data/manifest.json`);
} catch (e) {
  console.warn(`Nothing to restore from ${SITE}: ${e instanceof Error ? e.message : e}`);
  process.exit(strict ? 1 : 0);
}
if (args.has("--manifest")) writeFileSync(join(DATA_DIR, "manifest.json"), `${JSON.stringify(manifest, null, 1)}\n`);

const known = new Set((await loadSources()).map((s) => s.id));
const queue = manifest.sources.filter((s) => known.has(s.id) && s.count > 0).map((s) => s.id);
let restored = 0;
let lost = 0;
await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        writeFileSync(join(DATA_DIR, `${id}.geojson`), await fetchBytes(`${SITE}/data/${id}.geojson`));
        restored++;
      } catch (e) {
        console.warn(`could not restore ${id}: ${e instanceof Error ? e.message : e}`);
        // A file that is not on the site (404) cannot be lost by deploying; anything else might be.
        if (!(e instanceof HttpError && e.status === 404)) lost++;
      }
    }
  }),
);
console.log(`Restored ${restored} layers from ${SITE}.`);
if (strict && lost > 0) {
  console.error(`${lost} published layers could not be downloaded; not continuing.`);
  process.exit(1);
}
