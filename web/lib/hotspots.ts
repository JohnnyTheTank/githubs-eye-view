/**
 * Hotspots (docs/features/hotspots.md, ADR 0045): places where several themes light up on the same day. The build
 * grids the world, counts per cell which layers have something in it, and keeps the best scoring cells. Shared by
 * the build (Node) and the web app, so it must stay free of DOM and Node APIs.
 */
import type { Theme } from "../../collector/lib/themes.ts";
import { type Area, boxOf } from "./area.ts";
import type { Feature } from "./mapdata.ts";

/** One layer as the scoring sees it: where its features are, and what kind of layer it is. */
export interface HotspotLayer {
  id: string;
  theme: Theme;
  points: [lon: number, lat: number][];
}

export interface Hotspot {
  /** Centre of the cell, in degrees. */
  lon: number;
  lat: number;
  score: number;
  /** The themes that light up here, most contributing first. */
  themes: Theme[];
  /** The layers that light up here with the number of features in the cell, most contributing first. */
  layers: [id: string, count: number][];
  /** What the Area filter is set to when the hotspot is opened: the cell, with a margin. */
  area: Area;
  /** The nearest city of some size, e.g. "Kharkiv, Ukraine"; absent when none is near. */
  place?: string;
}

export interface HotspotFile {
  generatedAt: string;
  hotspots: Hotspot[];
}

export const CELL_DEGREES = 1;
export const MIN_THEMES = 3;
export const TOP = 20;
/** Cells this close (in cells) to a better scoring one are the same hotspot, not a second one. */
const NEIGHBOURHOOD = 2;
/** Lines and areas wider than this (degrees) say nothing about one place and are left out. */
const MAX_SPAN = 4;
/** The Area filter's margin around a cell, in degrees: a hotspot rarely sits exactly in one cell. */
const MARGIN = 0.5;
/** A city counts as the hotspot's place when it lies within this many kilometres. */
export const PLACE_KM = 150;

/** `points` without those within a hair of a country's centre: country-level data sits there (ADR 0011), not in a place. */
export function withoutCentres(points: [number, number][], centres: readonly [number, number][]): [number, number][] {
  const key = ([lon, lat]: [number, number]) => `${Math.round(lon * 100)},${Math.round(lat * 100)}`;
  const at = new Set(centres.map(key));
  return points.filter((p) => !at.has(key(p)));
}

/** A representative position per feature: a point itself, a line's or area's centre when it is local. */
export function pointsOf(features: Feature[]): [number, number][] {
  const out: [number, number][] = [];
  for (const { geometry } of features) {
    const { type, coordinates } = geometry;
    if (type === "Point") out.push([coordinates[0], coordinates[1]]);
    else if (type === "MultiPoint") for (const c of coordinates) out.push([c[0], c[1]]);
    else {
      const box = boxOf(coordinates);
      if (box && box.e - box.w <= MAX_SPAN && box.n - box.s <= MAX_SPAN)
        out.push([(box.w + box.e) / 2, (box.s + box.n) / 2]);
    }
  }
  return out;
}

const COLUMNS = Math.ceil(360 / CELL_DEGREES);
const ROWS = Math.ceil(180 / CELL_DEGREES);

function cellOf(lon: number, lat: number): number {
  const x = Math.min(COLUMNS - 1, Math.max(0, Math.floor((lon + 180) / CELL_DEGREES)));
  const y = Math.min(ROWS - 1, Math.max(0, Math.floor((lat + 90) / CELL_DEGREES)));
  return y * COLUMNS + x;
}

/** Whether two cells are within `NEIGHBOURHOOD` of each other, across the antimeridian too. */
function near(a: number, b: number): boolean {
  const dx = Math.abs((a % COLUMNS) - (b % COLUMNS));
  return (
    Math.min(dx, COLUMNS - dx) <= NEIGHBOURHOOD &&
    Math.abs(Math.floor(a / COLUMNS) - Math.floor(b / COLUMNS)) <= NEIGHBOURHOOD
  );
}

interface Lit {
  layer: HotspotLayer;
  count: number;
  /** What this layer adds to the cell's score. */
  weight: number;
}

/**
 * The best places with at least `minThemes` themes lighting up. The caller passes the layers worth comparing: the
 * OSINT lens (ADR 0045), because city data such as buses and street trees would light up every big city. A layer's
 * weight is how rare it is (a layer that is lit nearly everywhere says little) and grows a little with its number of
 * features there. The score of a cell is the sum of its layers' weights.
 */
export function findHotspots(layers: HotspotLayer[], options: { minThemes?: number; top?: number } = {}): Hotspot[] {
  const { minThemes = MIN_THEMES, top = TOP } = options;
  const counts = layers.map((l) => {
    const cells = new Map<number, number>();
    for (const [lon, lat] of l.points) {
      const c = cellOf(lon, lat);
      cells.set(c, (cells.get(c) ?? 0) + 1);
    }
    return cells;
  });
  const lit = new Set(counts.flatMap((c) => [...c.keys()]));
  if (lit.size === 0) return [];

  const byCell = new Map<number, Lit[]>();
  layers.forEach((layer, i) => {
    const cells = counts[i];
    const rarity = Math.log(1 + lit.size / cells.size);
    for (const [cell, count] of cells) {
      const weight = rarity * (1 + 0.25 * Math.log10(count));
      byCell.set(cell, [...(byCell.get(cell) ?? []), { layer, count, weight }]);
    }
  });

  const ranked = [...byCell]
    .map(([cell, found]) => ({ cell, found, themes: new Set(found.map((f) => f.layer.theme)) }))
    .filter((c) => c.themes.size >= minThemes)
    .map((c) => ({ ...c, score: c.found.reduce((sum, f) => sum + f.weight, 0) }))
    .sort((a, b) => b.score - a.score || a.cell - b.cell);

  const kept: typeof ranked = [];
  for (const c of ranked) {
    if (kept.length >= top) break;
    if (!kept.some((k) => near(k.cell, c.cell))) kept.push(c);
  }

  return kept.map(({ cell, found, score }) => {
    const west = (cell % COLUMNS) * CELL_DEGREES - 180;
    const south = Math.floor(cell / COLUMNS) * CELL_DEGREES - 90;
    const sorted = [...found].sort((a, b) => b.weight - a.weight || a.layer.id.localeCompare(b.layer.id));
    const themeWeight = new Map<Theme, number>();
    for (const f of sorted) themeWeight.set(f.layer.theme, (themeWeight.get(f.layer.theme) ?? 0) + f.weight);
    const lon = round(west + CELL_DEGREES / 2);
    const lat = round(south + CELL_DEGREES / 2);
    return {
      lon,
      lat,
      score: Math.round(score * 10) / 10,
      themes: [...themeWeight].sort((a, b) => b[1] - a[1]).map(([theme]) => theme),
      layers: sorted.map((f) => [f.layer.id, f.count] as [string, number]),
      area: {
        w: round(Math.max(-180, west - MARGIN)),
        s: round(Math.max(-90, south - MARGIN)),
        e: round(Math.min(180, west + CELL_DEGREES + MARGIN)),
        n: round(Math.min(90, south + CELL_DEGREES + MARGIN)),
      },
    };
  });
}

const round = (x: number) => Math.round(x * 100) / 100;

/** Cities within this many kilometres of the hotspot compete by size: the district of a big city names the big city. */
export const NEAR_KM = 50;

/**
 * "City, Country" for a hotspot: the biggest city within `NEAR_KM`, else the nearest within `PLACE_KM`, else nothing.
 * A small town beside a metropolis is not what a visitor knows the place by.
 */
export function placeName(
  lon: number,
  lat: number,
  cities: readonly { name: string; country: string; lon: number; lat: number; pop?: number }[],
): string | undefined {
  const cos = Math.cos((lat * Math.PI) / 180);
  let big: (typeof cities)[number] | undefined;
  let nearest: (typeof cities)[number] | undefined;
  let nearestKm = PLACE_KM;
  for (const c of cities) {
    const dy = (c.lat - lat) * 111;
    if (Math.abs(dy) > PLACE_KM) continue;
    let dlon = Math.abs(c.lon - lon);
    if (dlon > 180) dlon = 360 - dlon;
    const km = Math.hypot(dy, dlon * 111 * cos);
    if (km <= NEAR_KM && (c.pop ?? 0) > (big?.pop ?? -1)) big = c;
    if (km < nearestKm) {
      nearestKm = km;
      nearest = c;
    }
  }
  const city = big ?? nearest;
  return city && `${city.name}, ${city.country}`;
}
