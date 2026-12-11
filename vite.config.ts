import { cpSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, normalize, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { GROUPS } from "./collector/lib/groups.ts";
import { roundDown } from "./collector/lib/stats.ts";
import type { Manifest } from "./web/config.ts";
import { type Catalogue, type LayerEntry, mergeFeatures, planLayers } from "./web/lib/catalogue.ts";
import { detailChunks, encodeLayer, type Feature } from "./web/lib/mapdata.ts";

const DATA_DIR = resolve(import.meta.dirname, "data");

function readFeatures(id: string): Feature[] {
  const file = join(DATA_DIR, `${id}.geojson`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).features : [];
}

function plan(): Catalogue {
  const manifest: Manifest = JSON.parse(readFileSync(join(DATA_DIR, "manifest.json"), "utf8"));
  return { generatedAt: manifest.generatedAt, layers: planLayers(manifest, GROUPS) };
}

/** How many repositories are on the map, for the page title and description; vague before the first collection. */
function repoCount(): string {
  if (!existsSync(join(DATA_DIR, "manifest.json"))) return "hundreds of";
  const layers = plan().layers.filter((l) => l.count > 0);
  return roundDown(new Set(layers.flatMap((l) => l.sources.map((s) => s.repo))).size);
}

/** The merged features of one layer, ready to be encoded. */
function buildLayer(layer: LayerEntry) {
  const dedupe = GROUPS.find((g) => g.id === layer.id)?.dedupe;
  return mergeFeatures(
    layer.sources.map((s) => readFeatures(s.id)),
    dedupe,
  );
}

/** The catalogue with the feature counts that remain after merging. */
function countedCatalogue(counts: Map<string, number>): Catalogue {
  const catalogue = plan();
  for (const layer of catalogue.layers) layer.count = counts.get(layer.id) ?? layer.count;
  return catalogue;
}

/** Writes data/layers.json, data/map/<layer>.json and data/details/<layer>/<chunk>.json (ADR 0015, 0017). */
function writeCompact(out: string) {
  mkdirSync(join(out, "map"), { recursive: true });
  const counts = new Map<string, number>();
  for (const layer of plan().layers) {
    const { features, size, ranges } = buildLayer(layer);
    counts.set(layer.id, features.length);
    if (features.length === 0) continue;
    writeFileSync(join(out, "map", `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges)));
    mkdirSync(join(out, "details", layer.id), { recursive: true });
    detailChunks(features).forEach((chunk, k) => {
      writeFileSync(join(out, "details", layer.id, `${k}.json`), JSON.stringify(chunk));
    });
  }
  writeFileSync(join(out, "layers.json"), JSON.stringify(countedCatalogue(counts)));
}

/** Development only: one merged layer at a time, kept until the next collection run. */
const cache = new Map<string, ReturnType<typeof buildLayer>>();
let cachedFor = 0;
function devLayer(id: string) {
  const catalogue = plan();
  // The file's time, not generatedAt: a partial collection run keeps generatedAt.
  const written = statSync(join(DATA_DIR, "manifest.json")).mtimeMs;
  if (written !== cachedFor) cache.clear();
  cachedFor = written;
  const layer = catalogue.layers.find((l) => l.id === id);
  if (!layer) return undefined;
  let built = cache.get(id);
  if (!built) {
    built = buildLayer(layer);
    cache.set(id, built);
  }
  return built;
}

/**
 * Serves ./data at /data during development and copies it into dist/data on build,
 * so the collector output never has to live inside web/. The compact files the browser
 * uses are derived from the GeoJSON here: on request in development, as files on build.
 */
function dataDir(): Plugin {
  return {
    name: "githubs-eye-data",
    transformIndexHtml: (html) => html.replaceAll("{{repos}}", repoCount()),
    configureServer(server) {
      server.middlewares.use("/data", (req, res, next) => {
        const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0])).replace(/^(\.\.[/\\])+/, "");

        const send = (body: unknown) => {
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-cache");
          res.end(JSON.stringify(body));
        };
        if (/^[/\\]?layers\.json$/.test(rel)) return send(plan());
        const compact = /^[/\\]?(map|details)[/\\]([a-z0-9-]+)(?:[/\\](\d+))?\.json$/.exec(rel);
        if (compact) {
          const built = devLayer(compact[2]);
          if (!built) return next();
          return send(
            compact[1] === "map"
              ? encodeLayer(built.features, built.size, built.ranges)
              : (detailChunks(built.features)[Number(compact[3])] ?? []),
          );
        }

        const file = join(DATA_DIR, rel);
        if (!file.startsWith(DATA_DIR) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader("content-type", file.endsWith(".json") ? "application/json" : "application/geo+json");
        res.setHeader("cache-control", "no-cache");
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (!existsSync(DATA_DIR)) return;
      const out = resolve(import.meta.dirname, "dist", "data");
      cpSync(DATA_DIR, out, { recursive: true });
      writeCompact(out);
    },
  };
}

export default defineConfig({
  root: "web",
  base: "./",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  plugins: [dataDir()],
});
