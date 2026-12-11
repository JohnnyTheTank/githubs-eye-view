/**
 * Downloads the layer files of the published site into data/, so that a collection run can keep
 * the last good data for sources that fail (ADR 0014), and so that local development can start
 * without collecting. Run with `npm run restore`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchBytes, fetchJson } from "./lib/fetch.ts";
import { loadSources, type Manifest } from "./run.ts";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const SITE = (process.env.SITE_URL ?? "https://johnnythetank.github.io/githubs-eye-view").replace(/\/$/, "");

mkdirSync(DATA_DIR, { recursive: true });
let manifest: Manifest;
try {
  manifest = await fetchJson<Manifest>(`${SITE}/data/manifest.json`);
} catch (e) {
  console.warn(`Nothing to restore from ${SITE}: ${e instanceof Error ? e.message : e}`);
  process.exit(0);
}

const known = new Set((await loadSources()).map((s) => s.id));
const queue = manifest.sources.filter((s) => known.has(s.id) && s.count > 0).map((s) => s.id);
let restored = 0;
await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        writeFileSync(join(DATA_DIR, `${id}.geojson`), await fetchBytes(`${SITE}/data/${id}.geojson`));
        restored++;
      } catch (e) {
        console.warn(`could not restore ${id}: ${e instanceof Error ? e.message : e}`);
      }
    }
  }),
);
console.log(`Restored ${restored} layers from ${SITE}.`);
