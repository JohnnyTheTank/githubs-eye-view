/**
 * The layer selection in the URL, next to MapLibre's camera (`#view=…&theme=flights`), so the address bar always holds
 * a link to what is on screen. See docs/features/sharing.md.
 */
import { areaIn } from "./area.ts";
import type { LayerEntry } from "./catalogue.ts";
import { LENSES } from "./lenses.ts";

/** Hash and query keys that carry a selection. */
const KEYS = ["lens", "theme", "layers", "new", "day", "area"] as const;

/** Links and remembered selections may name a source that is now part of a merged layer. */
export function layerIdsFor(ids: string[], layers: LayerEntry[]): string[] {
  const alias = new Map(layers.flatMap((l) => l.sources.map((x) => [x.id, l.id] as const)));
  return [...new Set(ids.map((id) => alias.get(id) ?? id))];
}

/** The layers of a lens that this catalogue has; an unknown lens has none. */
export function lensLayers(name: string, layers: LayerEntry[]): string[] {
  const lens = Object.hasOwn(LENSES, name) ? LENSES[name] : undefined;
  if (!lens) return [];
  const known = new Set(layers.map((s) => s.id));
  return layerIdsFor(lens.layers, layers).filter((id) => known.has(id));
}

/** Whether the link asks for new features only. */
export function onlyNewIn(params: URLSearchParams): boolean {
  return params.get("new") === "1";
}

/** The past day a link asks for, if any. */
export function dayIn(params: URLSearchParams): string | undefined {
  const day = params.get("day");
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
}

/** The selection a set of URL parameters names, or null when it names none. */
export function readSelection(params: URLSearchParams, layers: LayerEntry[]): string[] | null {
  const inLens = lensLayers(params.get("lens") ?? "", layers);
  if (inLens.length > 0) return inLens;
  const theme = params.get("theme");
  // An unknown theme (a typo, a theme that was renamed) names nothing, rather than an empty map.
  const inTheme = theme ? layers.filter((s) => s.theme === theme).map((s) => s.id) : [];
  if (inTheme.length > 0) return inTheme;
  const list = params.get("layers");
  // `new=1` on its own means every layer that has something new; `area=…` on its own, every layer with data.
  if (list === null) {
    if (onlyNewIn(params)) return layers.filter((s) => s.fresh).map((s) => s.id);
    return areaIn(params) ? layers.filter((s) => s.count > 0).map((s) => s.id) : null;
  }
  if (list === "all") return layers.map((s) => s.id);
  if (list === "" || list === "none") return [];
  return layerIdsFor(list.split(","), layers);
}

/** The shortest parameter that names exactly these layers: everything, a lens, one theme, or the list. */
export function selectionParam(enabled: ReadonlySet<string>, layers: LayerEntry[], onlyNew = false): string {
  const same = (other: string[]) => other.length === enabled.size && other.every((id) => enabled.has(id));
  if (onlyNew) {
    const fresh = layers.filter((s) => s.fresh).map((s) => s.id);
    return same(fresh) ? "new=1" : `${selectionParam(enabled, layers)}&new=1`;
  }
  const withData = (list: LayerEntry[]) => list.filter((s) => s.count > 0).map((s) => s.id);
  if (enabled.size === 0) return "layers=none";
  if (same(withData(layers))) return "layers=all";
  const hasData = new Set(withData(layers));
  const lens = Object.keys(LENSES).find((name) => same(lensLayers(name, layers).filter((id) => hasData.has(id))));
  if (lens) return `lens=${lens}`;
  const themes = [...new Set(layers.map((s) => s.theme))];
  const theme = themes.find((t) => same(withData(layers.filter((s) => s.theme === t))));
  return theme ? `theme=${theme}` : `layers=${[...enabled].sort().join(",")}`;
}

/**
 * The hash with the selection replaced and every other parameter (MapLibre's `view`) kept.
 * Written unencoded, as MapLibre writes its own part, so the link stays readable.
 */
export function hashWithSelection(hash: string, param: string): string {
  const parts = hash
    .replace(/^#/, "")
    .split("&")
    .filter((p) => p && !KEYS.some((k) => p === k || p.startsWith(`${k}=`)));
  return `#${[...parts, param].join("&")}`;
}

/** Whether two selections hold the same layers, in any order. */
export function sameIds(a: Iterable<string>, b: Iterable<string>): boolean {
  const x = new Set(a);
  const y = new Set(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
}
