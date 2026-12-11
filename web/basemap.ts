/** Restyles OpenFreeMap's dark style: continents and place names readable on the globe, both quieter than the data. */
import type { DataDrivenPropertyValueSpecification, Map as MapLibre } from "maplibre-gl";

const LAND = "#25334a";
const OCEAN = "#0a1628";
/** Place labels: light blue-grey with a dark navy outline, so they read on land, roads and data lines alike. */
const LABEL = "#b4c2d6";
const LABEL_HALO = "#121c2e";
const LABEL_SCALE = 1.15;

/**
 * [layer, paint property, colour]. The original style has water slightly lighter than land and both nearly
 * black. Layers a later version of the style no longer has are skipped.
 */
const COLORS = [
  ["background", "background-color", LAND],
  ["water", "fill-color", OCEAN],
  ["waterway", "line-color", OCEAN],
  ["landcover_wood", "fill-color", "#27374d"],
  ["landuse_park", "fill-color", "#27374d"],
  ["landuse_residential", "fill-color", "#2a3950"],
  ["landcover_glacier", "fill-color", "#31415a"],
  ["landcover_ice_shelf", "fill-color", "#31415a"],
  ["boundary_country_z0-4", "line-color", "#4a5f80"],
  ["boundary_country_z5-", "line-color", "#4a5f80"],
  ["boundary_state", "line-color", "#3a4b66"],
] as const;

export function styleBasemap(map: MapLibre) {
  for (const [id, property, color] of COLORS) {
    if (map.getLayer(id)) map.setPaintProperty(id, property, color);
  }
  // Place names stay readable; every other label is hidden so the data glows.
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol") continue;
    if (!/place|country|state|capital|city/.test(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
      continue;
    }
    map.setPaintProperty(layer.id, "text-color", LABEL);
    map.setPaintProperty(layer.id, "text-halo-color", LABEL_HALO);
    map.setPaintProperty(layer.id, "text-halo-width", 1.2);
    map.setPaintProperty(layer.id, "text-halo-blur", 0.5);
    map.setPaintProperty(layer.id, "text-opacity", 0.9);
    // The style's sizes (10 px for most places) are small on a globe; scale numbers and expressions alike.
    const size = scaleSize(map.getLayoutProperty(layer.id, "text-size"), LABEL_SCALE);
    if (size !== undefined)
      map.setLayoutProperty(layer.id, "text-size", size as DataDrivenPropertyValueSpecification<number>);
  }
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
