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
import { type Summary, summarise, unusualFile } from "./collector/lib/unusual.ts";
import type { Manifest } from "./web/config.ts";
import { type Catalogue, type LayerEntry, mergeFeatures, planLayers } from "./web/lib/catalogue.ts";
import { findHotspots, type HotspotFile, placeName, pointsOf, withoutCentres } from "./web/lib/hotspots.ts";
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
import { buildIndex, type LayerTitles, type SearchIndexFile, type ShardFile } from "./web/lib/search.ts";
import { lensLayers } from "./web/lib/selection.ts";
import { type SeriesChunk, type SeriesIndex, seriesChunks } from "./web/lib/series.ts";

/**
 * Where the collector's files are read from, where past days are, and where the build goes. The end-to-end tests point
 * all three at a tiny fixture and a directory of their own (docs/topics/end-to-end-tests.md); otherwise `data/`,
 * `history/` and `dist/`.
 */
const DATA_DIR = resolve(import.meta.dirname, process.env.EYE_DATA_DIR ?? "data");
/** Past days, one directory each, filled by `npm run history`. */
const HISTORY_DIR = resolve(import.meta.dirname, process.env.EYE_HISTORY_DIR ?? "history");
const OUT_DIR = resolve(import.meta.dirname, process.env.EYE_OUT_DIR ?? "dist");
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

const GAZETTEER_DIR = resolve(import.meta.dirname, "collector", "gazetteer", "data");
/** Cities this big name a hotspot (docs/features/hotspots.md). */
const PLACE_MIN_POPULATION = 50_000;

/**
 * The hotspots of the day (ADR 0045): places where several themes of the OSINT lens light up at once. `read` gives
 * the features of a layer, so the build and the development server each use what they have at hand.
 */
function hotspotsOf(catalogue: Catalogue, read: (layer: LayerEntry) => Feature[]): HotspotFile {
  const gazetteer = <T>(name: string): T => JSON.parse(readFileSync(join(GAZETTEER_DIR, name), "utf8"));
  const countries = gazetteer<{ iso2: string; name: string; lon: number; lat: number }[]>("countries.json");
  const centres = countries.map((c): [number, number] => [c.lon, c.lat]);
  const inLens = new Set(lensLayers("osint", catalogue.layers));
  const layers = catalogue.layers
    .filter((l) => l.count > 0 && inLens.has(l.id))
    .map((l) => ({ id: l.id, theme: l.theme, points: withoutCentres(pointsOf(read(l)), centres) }));
  const hotspots = findHotspots(layers);
  if (hotspots.length === 0) return { generatedAt: catalogue.generatedAt, hotspots };
  const countryName = new Map(countries.map((c) => [c.iso2, c.name]));
  const cities = gazetteer<[string, string, string, string, number, number, number][]>("cities.json")
    .filter((c) => c[6] >= PLACE_MIN_POPULATION)
    .map(([name, , cc, , lat, lon, pop]) => ({ name, country: countryName.get(cc) ?? cc, lat, lon, pop }));
  return {
    generatedAt: catalogue.generatedAt,
    hotspots: hotspots.map((h) => ({ ...h, place: placeName(h.lon, h.lat, cities) })),
  };
}

/**
 * Writes data/layers.json, data/map/<layer>.json and data/details/<layer>/<chunk>.json (ADR 0015, 0017). Returns the
 * new features of every layer for the feeds, the catalogue as written and the camera that frames each layer, for the
 * layer pages (ADR 0047), and what each layer comes to today for "Unusual today" (ADR 0044).
 */
function writeCompact(out: string) {
  mkdirSync(join(out, "map"), { recursive: true });
  const counts = new Map<string, { count: number; fresh: number }>();
  const views = new Map<string, string>();
  const news: FeedInput[] = [];
  const summaries = new Map<string, Summary>();
  const titles: LayerTitles[] = [];
  for (const layer of plan().layers) {
    const { features, size, ranges, fresh } = buildLayer(layer);
    counts.set(layer.id, { count: features.length, fresh: fresh.length });
    if (features.length > 0) summaries.set(layer.id, summarise(features));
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
    titles.push(titlesOf(layer.id, features));
    writeFileSync(join(out, "map", `${layer.id}.json`), JSON.stringify(encodeLayer(features, size, ranges, fresh)));
    mkdirSync(join(out, "details", layer.id), { recursive: true });
    detailChunks(features).forEach((chunk, k) => {
      writeFileSync(join(out, "details", layer.id, `${k}.json`), JSON.stringify(chunk));
    });
  }
  const catalogue = countedCatalogue(counts);
  writeFileSync(join(out, "layers.json"), JSON.stringify(catalogue));
  writeSearch(out, titles);
  writeFileSync(join(out, "hotspots.json"), JSON.stringify(hotspotsOf(catalogue, (l) => buildLayer(l).features)));
  return { catalogue, views, news, summaries };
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
        if (/^[/\\]?hotspots\.json$/.test(rel))
          return send(hotspotsOf(devCatalogue(), (l) => devLayer(l.id)!.features));
        if (/^[/\\]?history[/\\]index\.json$/.test(rel)) return send({ days: historyDays() });
        if (/^[/\\]?search[/\\]index\.json$/.test(rel)) return send(devSearchIndex().index);
        const bucket = /^[/\\]?search[/\\](\d+)\.json$/.exec(rel);
        if (bucket) return send(devSearchIndex().files.get(Number(bucket[1])) ?? {});
        if (/^[/\\]?series[/\\]index\.json$/.test(rel)) return send(devSeriesIndex());
        const series = /^[/\\]?series[/\\]([a-z0-9-]+)[/\\](\d+)\.json$/.exec(rel);
        if (series) {
          const chunk = devSeries(series[1]).get(Number(series[2]));
          return chunk ? send(chunk) : next();
        }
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
      const dist = OUT_DIR;
      if (!existsSync(DATA_DIR)) return writeLayerPages(dist, fonts);
      const out = join(dist, "data");
      cpSync(DATA_DIR, out, { recursive: true });
      const built = writeCompact(out);
      writeFeeds(dist, built.news);
      writeUnusual(out, built.summaries, writeHistory(out));
      writeSeries(out);
      writeLayerPages(dist, fonts, built);
    },
  };
}

export default defineConfig({
  root: "web",
  base: "./",
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  plugins: [dataDir()],
});
