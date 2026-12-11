/**
 * Restyles OpenFreeMap's dark style: continents and place names readable on the globe, both quieter than the data.
 * The light colour scheme paints the same style with other colours (ADR 0039), so switching keeps the data layers.
 */
import type { DataDrivenPropertyValueSpecification, Map as MapLibre, SkySpecification } from "maplibre-gl";
import type { Scheme } from "./lib/scheme.ts";

interface Palette {
  /** [layer, paint property, colour]. Layers a later version of the style no longer has are skipped. */
  colors: [string, string, string][];
  /** Place labels, and the outline that keeps them readable on land, roads and data lines alike. */
  label: string;
  halo: string;
  sky: Pick<SkySpecification, "sky-color" | "horizon-color" | "fog-color">;
  /**
   * The colour of everything else the style draws (roads, railways, buildings, airports), by layer type. The dark
   * style's own near-black colours fit the dark globe, so there they stay as the style has them.
   */
  rest?: { fill: string; line: string };
}

const DARK_LAND = "#25334a";
const DARK_OCEAN = "#0a1628";
const LIGHT_LAND = "#f5f7fa";
const LIGHT_OCEAN = "#c9d8e8";

/** The original style has water slightly lighter than land and both nearly black. */
const PALETTES: Record<Scheme, Palette> = {
  dark: {
    colors: [
      ["background", "background-color", DARK_LAND],
      ["water", "fill-color", DARK_OCEAN],
      ["waterway", "line-color", DARK_OCEAN],
      ["landcover_wood", "fill-color", "#27374d"],
      ["landuse_park", "fill-color", "#27374d"],
      ["landuse_residential", "fill-color", "#2a3950"],
      ["landcover_glacier", "fill-color", "#31415a"],
      ["landcover_ice_shelf", "fill-color", "#31415a"],
      ["boundary_country_z0-4", "line-color", "#4a5f80"],
      ["boundary_country_z5-", "line-color", "#4a5f80"],
      ["boundary_state", "line-color", "#3a4b66"],
    ],
    label: "#b4c2d6",
    halo: "#121c2e",
    sky: { "sky-color": "#06101f", "horizon-color": "#0d2a45", "fog-color": "#06101f" },
  },
  light: {
    colors: [
      ["background", "background-color", LIGHT_LAND],
      ["water", "fill-color", LIGHT_OCEAN],
      ["waterway", "line-color", LIGHT_OCEAN],
      ["landcover_wood", "fill-color", "#e6ede4"],
      ["landuse_park", "fill-color", "#e6ede4"],
      ["landuse_residential", "fill-color", "#eceff3"],
      ["landcover_glacier", "fill-color", "#ffffff"],
      ["landcover_ice_shelf", "fill-color", "#ffffff"],
      ["boundary_country_z0-4", "line-color", "#8fa1b8"],
      ["boundary_country_z5-", "line-color", "#8fa1b8"],
      ["boundary_state", "line-color", "#b9c5d4"],
    ],
    label: "#334155",
    halo: "#ffffff",
    sky: { "sky-color": "#d4e1ef", "horizon-color": "#f2f6fa", "fog-color": "#e3ebf4" },
    rest: { fill: "#e4e9ef", line: "#d3dbe5" },
  },
};

const LABEL_SCALE = 1.15;
/** What the style itself paints, so the dark scheme can have it back after the light one. */
const original = new Map<string, unknown>();

/** `setPaintProperty` for property names that are only known at run time. */
function setPaint(map: MapLibre, layer: string, property: string, value: unknown) {
  (map.setPaintProperty as (layer: string, property: string, value: unknown) => void).call(map, layer, property, value);
}

/** Once per style load: hides the labels that are not place names and makes the others larger. */
export function styleBasemap(map: MapLibre) {
  original.clear();
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol") continue;
    if (!/place|country|state|capital|city/.test(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
      continue;
    }
    map.setPaintProperty(layer.id, "text-halo-width", 1.2);
    map.setPaintProperty(layer.id, "text-halo-blur", 0.5);
    map.setPaintProperty(layer.id, "text-opacity", 0.9);
    // The style's sizes (10 px for most places) are small on a globe; scale numbers and expressions alike.
    const size = scaleSize(map.getLayoutProperty(layer.id, "text-size"), LABEL_SCALE);
    if (size !== undefined)
      map.setLayoutProperty(layer.id, "text-size", size as DataDrivenPropertyValueSpecification<number>);
  }
}

/** Paints the basemap and the sky for `scheme`; may be called again at any time. */
export function paintBasemap(map: MapLibre, scheme: Scheme) {
  const palette = PALETTES[scheme];
  const own = new Set(palette.colors.map(([id]) => id));
  for (const [id, property, color] of palette.colors) {
    if (map.getLayer(id)) setPaint(map, id, property, color);
  }
  for (const layer of map.getStyle().layers ?? []) {
    // Data layers are drawn by layers.ts and have "::" in their id.
    if (layer.id.includes("::")) continue;
    if (layer.type === "symbol") {
      map.setPaintProperty(layer.id, "text-color", palette.label);
      map.setPaintProperty(layer.id, "text-halo-color", palette.halo);
      continue;
    }
    if (own.has(layer.id) || (layer.type !== "fill" && layer.type !== "line")) continue;
    const property = layer.type === "fill" ? "fill-color" : "line-color";
    const key = `${layer.id}/${property}`;
    if (!original.has(key)) original.set(key, map.getPaintProperty(layer.id, property));
    const color = palette.rest ? palette.rest[layer.type] : original.get(key);
    setPaint(map, layer.id, property, color);
    if (layer.type === "fill") {
      const outline = `${layer.id}/fill-outline-color`;
      if (!original.has(outline)) original.set(outline, map.getPaintProperty(layer.id, "fill-outline-color"));
      setPaint(map, layer.id, "fill-outline-color", palette.rest ? palette.rest.line : original.get(outline));
    }
  }
  map.setSky({ ...palette.sky, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0] });
}

/**
 * Multiplies a `text-size` value by `factor`. A zoom expression must stay the top-level `interpolate` or `step`, so its
 * stop outputs are scaled rather than the whole expression wrapped. Anything else (legacy functions) gives undefined.
 */
export function scaleSize(size: unknown, factor: number): unknown {
  const scale = (value: unknown) => (typeof value === "number" ? value * factor : ["*", value, factor]);
  if (typeof size === "number") return size * factor;
  if (!Array.isArray(size)) return undefined;
  // ["interpolate", type, input, z0, v0, z1, v1, …] and ["step", input, v0, z1, v1, …]
  const first = size[0] === "interpolate" ? 4 : size[0] === "step" ? 2 : -1;
  if (first < 0) return ["*", size, factor];
  return size.map((value, i) => (i >= first && (i - first) % 2 === 0 ? scale(value) : value));
}
