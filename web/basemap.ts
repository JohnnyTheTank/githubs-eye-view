/** Restyles OpenFreeMap's dark style: continents readable on the globe, everything else behind the data. */
import type { Map as MapLibre } from "maplibre-gl";

const LAND = "#25334a";
const OCEAN = "#0a1628";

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
  // Push the labels into the background so the data glows.
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol") continue;
    if (/place|country|state|capital|city/.test(layer.id)) map.setPaintProperty(layer.id, "text-opacity", 0.55);
    else map.setLayoutProperty(layer.id, "visibility", "none");
  }
}
