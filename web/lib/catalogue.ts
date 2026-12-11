/**
 * Turns the collector's manifest (one entry per source) into the layers the browser shows, merging
 * grouped sources (ADR 0017). Shared by the build and the web app: no DOM or Node APIs.
 */
import type { Group } from "../../collector/lib/groups.ts";
import type { Theme } from "../../collector/lib/themes.ts";
import type { Category, Manifest, ManifestEntry } from "../config.ts";
import { freshFlags } from "./fresh.ts";
import { type Feature, type Range, sizeRange, sizes } from "./mapdata.ts";

export interface SourceInfo {
  id: string;
  name: string;
  repo: string;
  unit?: string;
  license?: string;
  count: number;
  status: ManifestEntry["status"];
  updatedAt: string | null;
  upstreamAt?: string | null;
}

export interface LayerEntry {
  id: string;
  name: string;
  theme: Theme;
  category: Category;
  description: string;
  style: ManifestEntry["style"];
  color?: string;
  count: number;
  /** How many of them are new since yesterday (docs/features/whats-new.md). */
  fresh?: number;
  /** One for a plain layer; several for a merged one. Features point into this list with `_s`. */
  sources: SourceInfo[];
}

export interface Catalogue {
  generatedAt: string;
  layers: LayerEntry[];
}

const info = (s: ManifestEntry): SourceInfo => ({
  id: s.id,
  name: s.name,
  repo: s.repo,
  unit: s.unit,
  license: s.license,
  count: s.count,
  status: s.status,
  updatedAt: s.updatedAt,
  upstreamAt: s.upstreamAt,
});

/** The layers in manifest order; a group takes the place of its first listed member. */
export function planLayers(manifest: Manifest, groups: Group[]): LayerEntry[] {
  const byId = new Map(manifest.sources.map((s) => [s.id, s]));
  const groupOf = new Map(groups.flatMap((g) => g.members.map((m) => [m, g] as const)));
  const done = new Set<string>();
  const layers: LayerEntry[] = [];
  for (const s of manifest.sources) {
    const group = groupOf.get(s.id);
    if (!group) {
      const { id, name, theme, category, description, style, color, count } = s;
      layers.push({ id, name, theme, category, description, style, color, count, sources: [info(s)] });
      continue;
    }
    if (done.has(group.id)) continue;
    done.add(group.id);
    const members = group.members.map((m) => byId.get(m)).filter((m): m is ManifestEntry => !!m);
    layers.push({
      id: group.id,
      name: group.name,
      theme: group.theme,
      category: members[0].category,
      description: group.description,
      style: members.every((m) => m.style === "heat") ? "heat" : "point",
      color: group.color,
      count: members.reduce((a, m) => a + m.count, 0),
      sources: members.map(info),
    });
  }
  return layers;
}

/**
 * Concatenates the member features, marking each with its source. Sizes are computed per member, because
 * their values have different units.
 */
export function mergeFeatures(
  members: Feature[][],
  dedupe?: Group["dedupe"],
  now: number = Date.now(),
): { features: Feature[]; size: number[]; ranges: (Range | null)[]; fresh: number[] } {
  const features: Feature[] = [];
  const size: number[] = [];
  /** Indexes of the features that are new since yesterday. */
  const fresh: number[] = [];
  /** Kept points by whole degree, for the duplicate search. */
  const grid = new Map<string, { lon: number; lat: number; t: number; s: number }[]>();

  members.forEach((list, s) => {
    const own = sizes(list);
    const isNew = freshFlags(list, now);
    list.forEach((f, k) => {
      if (dedupe && f.geometry.type === "Point") {
        const [lon, lat] = f.geometry.coordinates as number[];
        const t = Date.parse(f.properties?.time ?? "");
        if (!Number.isNaN(t)) {
          const x = Math.floor(lon);
          const y = Math.floor(lat);
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              const near = grid.get(`${x + dx},${y + dy}`) ?? [];
              const twin = near.some(
                (o) =>
                  o.s !== s &&
                  Math.abs(o.t - t) <= dedupe.minutes * 60_000 &&
                  Math.hypot((o.lat - lat) * 111, (o.lon - lon) * 111 * Math.cos((lat * Math.PI) / 180)) <= dedupe.km,
              );
              if (twin) return;
            }
          }
          const cell = `${x},${y}`;
          grid.set(cell, [...(grid.get(cell) ?? []), { lon, lat, t, s }]);
        }
      }
      if (isNew[k]) fresh.push(features.length);
      features.push(members.length > 1 ? { ...f, properties: { ...f.properties, _s: s } } : f);
      size.push(own[k]);
    });
  });
  return { features, size, ranges: members.map(sizeRange), fresh };
}
