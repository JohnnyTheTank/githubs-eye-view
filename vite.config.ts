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
import { buildFeeds, type FeedInput } from "./collector/lib/feed.ts";
import { GROUPS } from "./collector/lib/groups.ts";
import { roundDown } from "./collector/lib/stats.ts";
import type { Manifest } from "./web/config.ts";
import { type Catalogue, type LayerEntry, mergeFeatures, planLayers } from "./web/lib/catalogue.ts";
import {
  colourTokens,
  layerPath,
  layerStyles,
  layerView,
  renderLayerPage,
  renderSitemap,
  SAFE_ID,
} from "./web/lib/layer-page.ts";
import { LENSES } from "./web/lib/lenses.ts";
import { brief, detailChunks, encodeLayer, type Feature } from "./web/lib/mapdata.ts";
import { type SeriesChunk, type SeriesIndex, seriesChunks } from "./web/lib/series.ts";

const DATA_DIR = resolve(import.meta.dirname, "data");
/** Past days, one directory each, filled by `npm run history`. */
const HISTORY_DIR = resolve(import.meta.dirname, "history");
/** The published site, for the links in the Atom feeds (ADR 0048); the same variable as `npm run restore`. */
const SITE = (process.env.SITE_URL ?? "https://johnnythetank.github.io/githubs-eye-view").replace(/\/$/, "");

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
 * Writes data/layers.json, data/map/<layer>.json and data/details/<layer>/<chunk>.json (ADR 0015, 0017). Returns the
 * new features of every layer for the feeds, the catalogue as written and the camera that frames each layer, for the
 * layer pages (ADR 0047).
 */
function writeCompact(out: string) {
  mkdirSync(join(out, "map"), { recursive: true });
  const counts = new Map<string, { count: number; fresh: number }>();
  const views = new Map<string, string>();
  const news: FeedInput[] = [];
  for (const layer of plan().layers) {
    const { features, size, ranges, fresh } = buildLayer(layer);
    counts.set(layer.id, { count: features.length, fresh: fresh.length });
    const view = layerView(features);
    if (view) views.set(layer.id, view);
    // Only the new features are kept, so 600 layers do not sit in memory at once.
    news.push({
      layer,
      features: fresh.map((i) => features[i]),
      fresh: fresh.map((_, k) => k),
      count: features.length,
    });
    if (features.length === 0) continue;
    writeFileSync(join(out, "map", `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges, fresh)));
    mkdirSync(join(out, "details", layer.id), { recursive: true });
    detailChunks(features).forEach((chunk, k) => {
      writeFileSync(join(out, "details", layer.id, `${k}.json`), JSON.stringify(chunk));
    });
  }
  const catalogue = countedCatalogue(counts);
  writeFileSync(join(out, "layers.json"), JSON.stringify(catalogue));
  return { catalogue, views, news };
}

/** Writes feed/new.xml and feed/<layer>.xml next to the data directory (ADR 0048). */
function writeFeeds(out: string, news: FeedInput[]) {
  mkdirSync(join(out, "feed"), { recursive: true });
  const generatedAt = plan().generatedAt;
  for (const [path, xml] of buildFeeds(news, LENSES.osint.layers, { site: SITE, generatedAt })) {
    writeFileSync(join(out, path), xml);
  }
}

/**
 * Writes dist/layer/<id>/index.html for every layer with data, dist/layer/layer.css and dist/sitemap.xml (ADR 0047).
 * Without collected data (pull request builds) the sitemap names the map alone.
 */
function writeLayerPages(dist: string, fonts: string[], built?: { catalogue: Catalogue; views: Map<string, string> }) {
  // closeBundle also runs when the development server stops, when there is no build to add to.
  if (!existsSync(dist)) return;
  const layers = (built?.catalogue.layers ?? []).filter((l) => l.count > 0 && SAFE_ID.test(l.id));
  const generatedAt = built?.catalogue.generatedAt ?? new Date().toISOString();
  const site = `${SITE}/`;
  writeFileSync(join(dist, "sitemap.xml"), renderSitemap(layers, generatedAt, site));
  if (layers.length === 0) return;
  const tokens = colourTokens(readFileSync(resolve(import.meta.dirname, "web", "style.css"), "utf8"));
  mkdirSync(join(dist, "layer"), { recursive: true });
  writeFileSync(join(dist, "layer", "layer.css"), layerStyles(tokens, fonts));
  const now = Date.now();
  for (const layer of layers) {
    mkdirSync(join(dist, layerPath(layer.id)), { recursive: true });
    const html = renderLayerPage(layer, { generatedAt, view: built?.views.get(layer.id), layers, now, site });
    writeFileSync(join(dist, layerPath(layer.id), "index.html"), html);
  }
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

/** The latest day, which comes last in a series: the day of the current data. */
function latestDay(): string {
  const manifest: Manifest = JSON.parse(readFileSync(join(DATA_DIR, "manifest.json"), "utf8"));
  return manifest.generatedAt.slice(0, 10);
}

/**
 * The value of each feature of a layer over the past days, in the chunks of its detail files (ADR 0043). Features
 * are recognised by key, or by title and position, as for "first seen".
 */
function layerSeries(layer: LayerEntry, today = buildLayer(layer).features): Map<number, SeriesChunk> {
  const days = historyDays();
  if (days.length === 0 || today.length === 0) return new Map();
  const past = days.map((day) => buildLayer(layer, join(HISTORY_DIR, day)).features);
  return seriesChunks(today, past, [...days, latestDay()]);
}

/** Writes data/series/index.json and data/series/<layer>/<chunk>.json for the layers that changed over the past days. */
function writeSeries(out: string) {
  const index: SeriesIndex = {};
  for (const layer of plan().layers) {
    for (const [n, chunk] of layerSeries(layer)) {
      const dir = join(out, "series", layer.id);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${n}.json`), JSON.stringify(chunk));
      index[layer.id] = [...(index[layer.id] ?? []), n];
    }
  }
  mkdirSync(join(out, "series"), { recursive: true });
  // Written even without series, so the site answers the question instead of a 404.
  writeFileSync(join(out, "series", "index.json"), JSON.stringify(index));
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

/** Development only: the series of one layer, kept until the next collection run. */
const seriesCache = new Map<string, Map<number, SeriesChunk>>();
let seriesFor = 0;
function devSeries(id: string): Map<number, SeriesChunk> {
  const written = statSync(join(DATA_DIR, "manifest.json")).mtimeMs;
  if (written !== seriesFor) seriesCache.clear();
  seriesFor = written;
  let found = seriesCache.get(id);
  if (!found) {
    const layer = plan().layers.find((l) => l.id === id);
    const built = layer && devLayer(id);
    found = layer && built ? layerSeries(layer, built.features) : new Map();
    seriesCache.set(id, found);
  }
  return found;
}

/** Development only: which chunks have series. The first call reads every layer of every past day. */
function devSeriesIndex(): SeriesIndex {
  const index: SeriesIndex = {};
  for (const layer of plan().layers) {
    const chunks = [...devSeries(layer.id).keys()];
    if (chunks.length > 0) index[layer.id] = chunks;
  }
  return index;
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
  /** The built font files (assets/….woff2), which the layer pages load too. */
  let fonts: string[] = [];
  return {
    name: "githubs-eye-data",
    generateBundle(_options, bundle) {
      fonts = Object.keys(bundle).filter((f) => f.endsWith(".woff2"));
    },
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
        if (/^[/\\]?series[/\\]index\.json$/.test(rel)) return send(devSeriesIndex());
        const series = /^[/\\]?series[/\\]([a-z0-9-]+)[/\\](\d+)\.json$/.exec(rel);
        if (series) {
          const chunk = devSeries(series[1]).get(Number(series[2]));
          return chunk ? send(chunk) : next();
        }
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
      const dist = resolve(import.meta.dirname, "dist");
      if (!existsSync(DATA_DIR)) return writeLayerPages(dist, fonts);
      const out = join(dist, "data");
      cpSync(DATA_DIR, out, { recursive: true });
      const built = writeCompact(out);
      writeFeeds(dist, built.news);
      writeHistory(out);
      writeSeries(out);
      writeLayerPages(dist, fonts, built);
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
