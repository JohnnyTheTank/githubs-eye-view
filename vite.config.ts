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
import { type Summary, summarise, unusualFile } from "./collector/lib/unusual.ts";
import type { Manifest } from "./web/config.ts";
import { type Catalogue, type LayerEntry, mergeFeatures, planLayers } from "./web/lib/catalogue.ts";
import { brief, detailChunks, encodeLayer, type Feature } from "./web/lib/mapdata.ts";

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

/**
 * Writes data/layers.json, data/map/<layer>.json and data/details/<layer>/<chunk>.json (ADR 0015, 0017). Returns what
 * each layer comes to today, for "Unusual today" (ADR 0044).
 */
function writeCompact(out: string) {
  mkdirSync(join(out, "map"), { recursive: true });
  const counts = new Map<string, { count: number; fresh: number }>();
  const summaries = new Map<string, Summary>();
  for (const layer of plan().layers) {
    const { features, size, ranges, fresh } = buildLayer(layer);
    counts.set(layer.id, { count: features.length, fresh: fresh.length });
    if (features.length > 0) summaries.set(layer.id, summarise(features));
    if (features.length === 0) continue;
    writeFileSync(join(out, "map", `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges, fresh)));
    mkdirSync(join(out, "details", layer.id), { recursive: true });
    detailChunks(features).forEach((chunk, k) => {
      writeFileSync(join(out, "details", layer.id, `${k}.json`), JSON.stringify(chunk));
    });
  }
  writeFileSync(join(out, "layers.json"), JSON.stringify(countedCatalogue(counts)));
  return summaries;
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
 * with the features they had then (ADR 0029). Popups of past days get name and value only (ADR 0030). Returns what
 * each layer came to on each day, oldest first, for "Unusual today" (ADR 0044).
 */
function writeHistory(out: string): Map<string, Summary>[] {
  const days = historyDays();
  // Written even without past days, so the site answers the question instead of a 404.
  mkdirSync(join(out, "history"), { recursive: true });
  writeFileSync(join(out, "history", "index.json"), JSON.stringify({ days }));
  if (days.length === 0) return [];
  const { layers } = plan();
  const past: Map<string, Summary>[] = [];
  for (const day of days) {
    const target = join(out, "history", day, "map");
    mkdirSync(target, { recursive: true });
    const summaries = new Map<string, Summary>();
    past.push(summaries);
    for (const layer of layers) {
      const { features, size, ranges } = buildLayer(layer, join(HISTORY_DIR, day));
      if (features.length === 0) continue;
      summaries.set(layer.id, summarise(features));
      writeFileSync(join(target, `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges)));
      const details = join(out, "history", day, "details", layer.id);
      mkdirSync(details, { recursive: true });
      detailChunks(brief(features)).forEach((chunk, k) => {
        writeFileSync(join(details, `${k}.json`), JSON.stringify(chunk));
      });
    }
  }
  return past;
}

/** The day the current data is from, as in the archive's names. */
const today = () =>
  (JSON.parse(readFileSync(join(DATA_DIR, "manifest.json"), "utf8")) as Manifest).generatedAt.slice(0, 10);

/** Writes data/unusual.json: the layers that stand out from the past days; no items without enough past days. */
function writeUnusual(out: string, now: Map<string, Summary>, past: Map<string, Summary>[]) {
  writeFileSync(join(out, "unusual.json"), JSON.stringify(unusualFile(today(), now, past)));
}

/** Development only: what every layer comes to on each day, kept until the next collection run. */
let unusualCache: { written: number; file: ReturnType<typeof unusualFile> } | undefined;
function devUnusual() {
  const written = statSync(join(DATA_DIR, "manifest.json")).mtimeMs;
  if (unusualCache?.written === written) return unusualCache.file;
  const { layers } = plan();
  const summaryOf = (dir: string) => {
    const summaries = new Map<string, Summary>();
    for (const layer of layers) {
      const { features } = buildLayer(layer, dir);
      if (features.length > 0) summaries.set(layer.id, summarise(features));
    }
    return summaries;
  };
  const file = unusualFile(
    today(),
    summaryOf(DATA_DIR),
    historyDays().map((day) => summaryOf(join(HISTORY_DIR, day))),
  );
  unusualCache = { written, file };
  return file;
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
        if (/^[/\\]?unusual\.json$/.test(rel)) return send(devUnusual());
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
      const now = writeCompact(out);
      writeUnusual(out, now, writeHistory(out));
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
