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
import type { GeoFeature, SourceContext, SourceDef } from "./lib/define.ts";
import { fetchBytes, fetchJson, fetchText, listDir, rawUrl } from "./lib/fetch.ts";
import { Gazetteer } from "./lib/gazetteer.ts";
import { roundCoords } from "./lib/geo.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES_DIR = join(ROOT, "collector", "sources");
const DATA_DIR = join(ROOT, "data");
const MAX_FEATURES = 8000;
const CONCURRENCY = 8;
const SOURCE_TIMEOUT_MS = 180_000;

export interface ManifestEntry {
  id: string;
  name: string;
  repo: string;
  category: SourceDef["category"];
  theme: SourceDef["theme"];
  description: string;
  style: NonNullable<SourceDef["style"]>;
  color?: string;
  unit?: string;
  license?: string;
  count: number;
  status: "ok" | "empty" | "error";
  error?: string;
  /** When this source last produced data. */
  updatedAt: string | null;
  /** When the collector last tried. */
  checkedAt: string;
  /** Start of the current series of failed runs; only when status = error. */
  failingSince?: string;
}

export interface Manifest {
  /** Time of the last run over all sources; a partial run keeps it. */
  generatedAt: string;
  sources: ManifestEntry[];
}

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

function makeContext(gaz: Gazetteer): SourceContext {
  return { raw: rawUrl, text: fetchText, json: fetchJson, bytes: fetchBytes, listDir, gaz };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms / 1000}s`)), ms).unref()),
  ]);
}

function clean(features: GeoFeature[]): GeoFeature[] {
  return features.slice(0, MAX_FEATURES).map((f) => ({
    type: "Feature",
    geometry: { ...f.geometry, coordinates: roundCoords(f.geometry.coordinates) } as GeoFeature["geometry"],
    properties: f.properties,
  }));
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

  const gaz = new Gazetteer();
  const ctx = makeContext(gaz);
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
        checkedAt: now,
      } as const;
      try {
        const features = clean(await withTimeout(def.collect(ctx), SOURCE_TIMEOUT_MS));
        if (features.length > 0) {
          writeFileSync(join(DATA_DIR, `${def.id}.geojson`), JSON.stringify({ type: "FeatureCollection", features }));
        }
        const prev = prevById.get(def.id);
        results.set(def.id, {
          ...base,
          count: features.length > 0 ? features.length : (prev?.count ?? 0),
          status: features.length > 0 ? "ok" : "empty",
          updatedAt: features.length > 0 ? now : (prev?.updatedAt ?? null),
        });
        console.log(`✓ ${def.id.padEnd(40)} ${String(features.length).padStart(6)}  ${Date.now() - started} ms`);
      } catch (e) {
        const prev = prevById.get(def.id);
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
