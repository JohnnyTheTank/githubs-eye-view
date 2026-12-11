import {
  cpSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, normalize, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { GROUPS } from "./collector/lib/groups.ts";
import { roundDown } from "./collector/lib/stats.ts";
import type { Manifest } from "./web/config.ts";
import { type Catalogue, type LayerEntry, mergeFeatures, planLayers } from "./web/lib/catalogue.ts";
import { brief, detailChunks, encodeLayer, type Feature } from "./web/lib/mapdata.ts";
import { buildIndex, type LayerTitles, type SearchIndexFile, type ShardFile } from "./web/lib/search.ts";

const DATA_DIR = resolve(import.meta.dirname, "data");
/** Past days, one directory each, filled by `npm run history`. */
const HISTORY_DIR = resolve(import.meta.dirname, "history");

function readFeatures(id: string, dir: string): Feature[] {
  const file = join(dir, `${id}.geojson`);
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
function buildLayer(layer: LayerEntry, dir = DATA_DIR) {
  const dedupe = GROUPS.find((g) => g.id === layer.id)?.dedupe;
  return mergeFeatures(
    layer.sources.map((s) => readFeatures(s.id, dir)),
    dedupe,
  );
}

/** The catalogue with the feature counts that remain after merging, and how many of them are new. */
function countedCatalogue(built: Map<string, { count: number; fresh: number }>): Catalogue {
  const catalogue = plan();
  for (const layer of catalogue.layers) {
    const found = built.get(layer.id);
    if (!found) continue;
    layer.count = found.count;
    if (found.fresh > 0) layer.fresh = found.fresh;
  }
  return catalogue;
}

/** The titles of a layer's features in feature order, for the search index (ADR 0046). */
const titlesOf = (id: string, features: Feature[]): LayerTitles => ({
  id,
  titles: features.map((f) => f.properties?.title),
});

/** Writes data/search/index.json and data/search/<bucket>.json: the titles of the latest data, for "Find a thing". */
function writeSearch(out: string, layers: LayerTitles[]) {
  const { files, index } = buildIndex(layers);
  mkdirSync(join(out, "search"), { recursive: true });
  writeFileSync(join(out, "search", "index.json"), JSON.stringify(index));
  for (const [bucket, file] of files) writeFileSync(join(out, "search", `${bucket}.json`), JSON.stringify(file));
}

/** Writes data/layers.json, data/map/<layer>.json and data/details/<layer>/<chunk>.json (ADR 0015, 0017), and the search index. */
function writeCompact(out: string) {
  mkdirSync(join(out, "map"), { recursive: true });
  const counts = new Map<string, { count: number; fresh: number }>();
  const titles: LayerTitles[] = [];
  for (const layer of plan().layers) {
    const { features, size, ranges, fresh } = buildLayer(layer);
    counts.set(layer.id, { count: features.length, fresh: fresh.length });
    if (features.length === 0) continue;
    titles.push(titlesOf(layer.id, features));
    writeFileSync(join(out, "map", `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges, fresh)));
    mkdirSync(join(out, "details", layer.id), { recursive: true });
    detailChunks(features).forEach((chunk, k) => {
      writeFileSync(join(out, "details", layer.id, `${k}.json`), JSON.stringify(chunk));
    });
  }
  writeFileSync(join(out, "layers.json"), JSON.stringify(countedCatalogue(counts)));
  writeSearch(out, titles);
}

/** The downloaded past days, oldest first. */
function historyDays(): string[] {
  if (!existsSync(HISTORY_DIR)) return [];
  return readdirSync(HISTORY_DIR)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
}

/**
 * Writes data/history/<day>/map and details for every downloaded day and data/history/index.json: today's layers,
 * with the features they had then (ADR 0029). Popups of past days get name and value only (ADR 0030).
 */
function writeHistory(out: string) {
  const days = historyDays();
  // Written even without past days, so the site answers the question instead of a 404.
  mkdirSync(join(out, "history"), { recursive: true });
  writeFileSync(join(out, "history", "index.json"), JSON.stringify({ days }));
  if (days.length === 0) return;
  const { layers } = plan();
  for (const day of days) {
    const target = join(out, "history", day, "map");
    mkdirSync(target, { recursive: true });
    for (const layer of layers) {
      const { features, size, ranges } = buildLayer(layer, join(HISTORY_DIR, day));
      if (features.length === 0) continue;
      writeFileSync(join(target, `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges)));
      const details = join(out, "history", day, "details", layer.id);
      mkdirSync(details, { recursive: true });
      detailChunks(brief(features)).forEach((chunk, k) => {
        writeFileSync(join(details, `${k}.json`), JSON.stringify(chunk));
      });
    }
  }
}

/** Development only: one merged layer at a time, kept until the next collection run. */
const cache = new Map<string, ReturnType<typeof buildLayer>>();
let cachedFor = 0;
function devLayer(id: string, catalogue = plan(), day?: string) {
  // The file's time, not generatedAt: a partial collection run keeps generatedAt.
  const written = statSync(join(DATA_DIR, "manifest.json")).mtimeMs;
  if (written !== cachedFor) cache.clear();
  cachedFor = written;
  const layer = catalogue.layers.find((l) => l.id === id);
  if (!layer) return undefined;
  const key = day ? `${day}/${id}` : id;
  let built = cache.get(key);
  if (!built) {
    built = buildLayer(layer, day ? join(HISTORY_DIR, day) : DATA_DIR);
    cache.set(key, built);
  }
  return built;
}

/** Development only: the catalogue as the build writes it. The first call after a collection reads every layer. */
function devCatalogue(): Catalogue {
  const catalogue = plan();
  const counts = catalogue.layers.map((l) => {
    const built = devLayer(l.id, catalogue)!;
    return [l.id, { count: built.features.length, fresh: built.fresh.length }] as const;
  });
  return countedCatalogue(new Map(counts));
}

/** Development only: the search index of the latest data, built once per collection run. */
let devSearch: { files: Map<number, ShardFile>; index: SearchIndexFile } | undefined;
let devSearchFor = 0;
function devSearchIndex() {
  const catalogue = plan();
  const written = statSync(join(DATA_DIR, "manifest.json")).mtimeMs;
  if (!devSearch || devSearchFor !== written) {
    devSearch = buildIndex(catalogue.layers.map((l) => titlesOf(l.id, devLayer(l.id, catalogue)!.features)));
    devSearchFor = written;
  }
  return devSearch;
}

/**
 * Chrome's origin trial for WebMCP (ADR 0039): its token, registered for the site's origin, comes from the build's
 * environment. Without one the agent tools still work where WebMCP is switched on by flag or extension.
 */
function originTrial(): string {
  const token = process.env.WEBMCP_OT_TOKEN?.trim();
  return token && /^[A-Za-z0-9+/=]+$/.test(token) ? `<meta http-equiv="origin-trial" content="${token}">\n` : "";
}

/**
 * Serves ./data at /data during development and copies it into dist/data on build,
 * so the collector output never has to live inside web/. The compact files the browser
 * uses are derived from the GeoJSON here: on request in development, as files on build.
 */
function dataDir(): Plugin {
  return {
    name: "githubs-eye-data",
    transformIndexHtml: (html) =>
      html.replaceAll("{{repos}}", repoCount()).replace("</head>", `${originTrial()}</head>`),
    configureServer(server) {
      server.middlewares.use("/data", (req, res, next) => {
        const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0])).replace(/^(\.\.[/\\])+/, "");

        const send = (body: unknown) => {
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-cache");
          res.end(JSON.stringify(body));
        };
        if (/^[/\\]?layers\.json$/.test(rel)) return send(devCatalogue());
        if (/^[/\\]?history[/\\]index\.json$/.test(rel)) return send({ days: historyDays() });
        if (/^[/\\]?search[/\\]index\.json$/.test(rel)) return send(devSearchIndex().index);
        const bucket = /^[/\\]?search[/\\](\d+)\.json$/.exec(rel);
        if (bucket) return send(devSearchIndex().files.get(Number(bucket[1])) ?? {});
        const compact =
          /^[/\\]?(?:history[/\\](\d{4}-\d{2}-\d{2})[/\\])?(map|details)[/\\]([a-z0-9-]+)(?:[/\\](\d+))?\.json$/.exec(
            rel,
          );
        if (compact) {
          const [, day, kind, id, chunk] = compact;
          const built = devLayer(id, plan(), day);
          if (!built) return next();
          if (kind === "details") {
            return send(detailChunks(day ? brief(built.features) : built.features)[Number(chunk)] ?? []);
          }
          return send(encodeLayer(built.features, built.size, built.ranges, day ? [] : built.fresh));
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
      writeHistory(out);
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
