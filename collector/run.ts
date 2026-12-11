/**
 * Runs every source in collector/sources/, writes data/<id>.geojson and data/manifest.json.
 *
 *   npm run collect                 # all sources
 *   npm run collect -- --only a,b   # just these ids (merged into the existing manifest)
 *   npm run collect -- --new        # just the sources the manifest does not know yet (combines with --only)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { type GeoFeature, MAX_FEATURES, type SourceContext, type SourceDef } from "./lib/define.ts";
import { fetchBytes, fetchJson, fetchText, listDir, rawUrl } from "./lib/fetch.ts";
import { markFirstSeen } from "./lib/first-seen.ts";
import { Gazetteer } from "./lib/gazetteer.ts";
import { roundCoords, sample } from "./lib/geo.ts";
import type { Manifest, ManifestEntry } from "./lib/manifest.ts";
import { githubGraphQL, type Reads, upstreamDates } from "./lib/upstream.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES_DIR = join(ROOT, "collector", "sources");
const DATA_DIR = join(ROOT, "data");
const CONCURRENCY = 8;
/** Above the worst case of one request with its retries (3 × 60 s plus backoff), so a real error is reported. */
const SOURCE_TIMEOUT_MS = 240_000;
/** The upstream dates are a nice-to-have: they must never cost the run its manifest. */
const UPSTREAM_TIMEOUT_MS = 5 * 60_000;
/** A source that had this many features and now has less than this share is held back (ADR 0023). */
const COLLAPSE_MIN = 20;
const COLLAPSE_SHARE = 0.1;
const HELD_DAYS = 3;

export type { Manifest, ManifestEntry };

export async function loadSources(): Promise<SourceDef[]> {
  const files = readdirSync(SOURCES_DIR)
    .filter((f) => f.endsWith(".ts") && !f.startsWith("_"))
    .sort();
  const defs: SourceDef[] = [];
  for (const f of files) {
    const mod = await import(pathToFileURL(join(SOURCES_DIR, f)).href);
    const def: SourceDef = mod.default;
    if (!def?.id) throw new Error(`${f} has no default export from defineSource()`);
    if (`${def.id}.ts` !== f) throw new Error(`${f}: id "${def.id}" must match the file name`);
    defs.push(def);
  }
  return defs;
}

/** The ids a partial run asks for, or undefined for a run over all sources. */
export function selection(args: string[], all: string[], known: Set<string>): Set<string> | undefined {
  const onlyAt = args.indexOf("--only");
  const onlyNew = args.includes("--new");
  if (onlyAt < 0 && !onlyNew) return undefined;
  const wanted = new Set(onlyAt < 0 ? [] : (args[onlyAt + 1] ?? "").split(",").filter(Boolean));
  if (onlyNew) for (const id of all) if (!known.has(id)) wanted.add(id);
  return wanted;
}

/** When the series of failures that includes this one began. */
export function failingSince(prev: ManifestEntry | undefined, now: string): string {
  return prev?.status === "error" ? (prev.failingSince ?? prev.checkedAt) : now;
}

/** When the series of empty runs that includes this one began (ADR 0050). */
export function emptySince(prev: ManifestEntry | undefined, now: string): string {
  return prev?.status === "empty" ? (prev.emptySince ?? prev.checkedAt) : now;
}

/**
 * Since when a collapsed result has been held back, or undefined when the new result is to be taken. An empty
 * result is not held here: it never overwrites the old file. After HELD_DAYS the smaller result is believed.
 */
export function heldSince(prev: ManifestEntry | undefined, count: number, now: string): string | undefined {
  if (!prev || count === 0 || prev.count < COLLAPSE_MIN || count >= prev.count * COLLAPSE_SHARE) return undefined;
  const since = prev.status === "held" ? (prev.heldSince ?? now) : now;
  // Half a day of slack: the daily runs do not start at exactly the same time.
  return Date.parse(now) - Date.parse(since) < (HELD_DAYS - 0.5) * 86_400_000 ? since : undefined;
}

/**
 * The previous entry, as far as it still holds: when the layer's file is missing, it has no data to keep, so its count
 * and date go.
 */
export function keptOnly(prev: ManifestEntry | undefined, hasFile: boolean): ManifestEntry | undefined {
  return !prev || hasFile || prev.count === 0 ? prev : { ...prev, count: 0, updatedAt: null };
}

/** A context that notes what the source reads, for the upstream date, and stops its requests on `signal`. */
function makeContext(gaz: Gazetteer, reads: Reads, signal: AbortSignal): SourceContext {
  const raws = new Set<string>();
  const seen = (url: string) => {
    if (!raws.has(url)) reads.direct = true;
    return url;
  };
  return {
    raw(repo, branch, path) {
      reads.files.push({ repo, branch, path });
      const url = rawUrl(repo, branch, path);
      raws.add(url);
      return url;
    },
    text: (url, opts) => fetchText(seen(url), { ...opts, signal }),
    json: (url, opts) => fetchJson(seen(url), { ...opts, signal }),
    bytes: (url, opts) => fetchBytes(seen(url), { ...opts, signal }),
    listDir(repo, branch, dir) {
      reads.files.push({ repo, branch, path: dir.replace(/^\/|\/$/g, "") });
      return listDir(repo, branch, dir, { signal });
    },
    gaz,
  };
}

/** Runs `work` for at most `ms`; after that its requests are aborted, so it does not go on in the background. */
async function withTimeout<T>(work: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const stop = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error(`timed out after ${ms / 1000}s`);
      stop.abort(e);
      reject(e);
    }, ms).unref();
  });
  try {
    return await Promise.race([work(stop.signal), expired]);
  } finally {
    clearTimeout(timer);
  }
}

function clean(features: GeoFeature[]): GeoFeature[] {
  return sample(features, MAX_FEATURES).map((f) => ({
    type: "Feature",
    geometry: { ...f.geometry, coordinates: roundCoords(f.geometry.coordinates) } as GeoFeature["geometry"],
    properties: f.properties,
  }));
}

/**
 * Whether today's result may be compared with the previous one to find new features (ADR 0028). Not when either of
 * them is capped: a sample at even steps picks other features whenever the list changes, so what is missing from it
 * was not necessarily missing upstream (ADR 0024).
 */
export function canDate(collected: number, previous: unknown[] | undefined): previous is unknown[] {
  return collected <= MAX_FEATURES && !!previous && previous.length < MAX_FEATURES;
}

/** What the last run (or the published site) had for a source, if its file is here. */
function previousFeatures(file: string): GeoFeature[] | undefined {
  try {
    return JSON.parse(readFileSync(file, "utf8")).features;
  } catch {
    return undefined;
  }
}

async function main() {
  const args = process.argv.slice(2);

  mkdirSync(DATA_DIR, { recursive: true });
  const manifestPath = join(DATA_DIR, "manifest.json");
  const previous: Manifest | undefined = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, "utf8"))
    : undefined;
  const prevById = new Map(previous?.sources.map((s) => [s.id, s]));

  const all = await loadSources();
  const ids = new Set<string>();
  for (const s of all) {
    if (ids.has(s.id)) throw new Error(`duplicate source id ${s.id}`);
    ids.add(s.id);
  }
  const only = selection(args, [...ids], new Set(prevById.keys()));
  const todo = only ? all.filter((s) => only.has(s.id)) : all;
  if (only && todo.length !== only.size) {
    console.warn(`unknown ids: ${[...only].filter((id) => !ids.has(id)).join(", ")}`);
  }

  // Sources named with --only were changed or picked on purpose: a smaller result is not held back for them.
  const onlyList = args.includes("--only") ? (args[args.indexOf("--only") + 1] ?? "") : "";
  const forced = new Set(onlyList.split(",").filter(Boolean));

  const gaz = new Gazetteer();
  const reads = new Map<string, Reads>();
  const results = new Map<string, ManifestEntry>();
  const now = new Date().toISOString();
  const queue = [...todo];

  async function worker() {
    for (let def = queue.shift(); def; def = queue.shift()) {
      const started = Date.now();
      const base = {
        id: def.id,
        name: def.name,
        repo: def.repo,
        category: def.category,
        theme: def.theme,
        description: def.description,
        style: def.style ?? "point",
        color: def.color,
        unit: def.unit,
        license: def.license,
        cadence: def.cadence,
        checkedAt: now,
        upstreamAt: prevById.get(def.id)?.upstreamAt,
      } as const;
      const read: Reads = { files: [], direct: false };
      reads.set(def.id, read);
      const file = join(DATA_DIR, `${def.id}.geojson`);
      // Without its file (a restore that failed), an old count would name data that is not there.
      const prev = keptOnly(prevById.get(def.id), existsSync(file));
      try {
        const collected = await withTimeout((signal) => def.collect(makeContext(gaz, read, signal)), SOURCE_TIMEOUT_MS);
        const features = clean(collected);
        const held = forced.has(def.id) ? undefined : heldSince(prev, features.length, now);
        if (held) {
          results.set(def.id, {
            ...base,
            count: prev!.count,
            status: "held",
            heldSince: held,
            heldCount: features.length,
            updatedAt: prev!.updatedAt,
          });
          console.log(`! ${def.id.padEnd(40)} ${features.length} instead of ${prev!.count}: keeping the old data`);
          continue;
        }
        if (features.length > 0) {
          const previous = previousFeatures(file);
          const dated = markFirstSeen(features, canDate(collected.length, previous) ? previous : undefined, now);
          writeFileSync(file, JSON.stringify({ type: "FeatureCollection", features: dated }));
        }
        results.set(def.id, {
          ...base,
          count: features.length > 0 ? features.length : (prev?.count ?? 0),
          status: features.length > 0 ? "ok" : "empty",
          emptySince: features.length > 0 ? undefined : emptySince(prev, now),
          updatedAt: features.length > 0 ? now : (prev?.updatedAt ?? null),
        });
        console.log(`✓ ${def.id.padEnd(40)} ${String(features.length).padStart(6)}  ${Date.now() - started} ms`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        results.set(def.id, {
          ...base,
          count: prev?.count ?? 0,
          status: "error",
          error: msg.slice(0, 300),
          failingSince: failingSince(prev, now),
          updatedAt: prev?.updatedAt ?? null,
        });
        console.log(`✗ ${def.id.padEnd(40)} ${msg.slice(0, 160)}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  if (token && todo.length > 0) {
    const asked = todo.map((s) => ({ id: s.id, repo: s.repo, reads: reads.get(s.id)! }));
    try {
      const dates = await upstreamDates(asked, githubGraphQL(token, AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)));
      for (const [id, date] of dates) results.set(id, { ...results.get(id)!, upstreamAt: date });
      console.log(`Upstream dates for ${dates.size} of ${todo.length} sources.`);
    } catch (e) {
      console.warn(`Upstream dates skipped: ${e instanceof Error ? e.message : e}`);
    }
  }

  // Keep entries for sources that still exist but were not part of this run.
  const sources = all.map((s) => results.get(s.id) ?? prevById.get(s.id)).filter((s): s is ManifestEntry => !!s);
  const manifest: Manifest = { generatedAt: (only && previous?.generatedAt) || now, sources };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 1)}\n`);

  const ok = [...results.values()].filter((r) => r.status === "ok").length;
  console.log(
    `\n${ok}/${results.size} sources produced data this run; ${sources.filter((s) => s.count > 0).length} layers on the map.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
