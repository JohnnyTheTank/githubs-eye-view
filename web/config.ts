import type { Category } from "../collector/lib/define.ts";

export type { Manifest, ManifestEntry } from "../collector/lib/manifest.ts";
export { isOutdated, STALE_DAYS } from "../collector/lib/manifest.ts";
export type { Category };

/** Fallback marker colour per category. */
export const CATEGORY_COLORS: Record<Category, string> = {
  nature: "#3ee6a6",
  transport: "#5cb8ff",
  infrastructure: "#ffb347",
  society: "#ff5fa2",
};

/**
 * Layers switched on for first-time visitors and by the "Highlights" button. Keep this list short and
 * its files small: it is what a visitor downloads before seeing anything.
 * Ids that do not exist (or have no data) are skipped silently.
 */
export const FEATURED: string[] = [
  "flown-flight-tracks",
  "ship-positions",
  "bear-sightings",
  "antarctic-icebergs",
  "whale-sightings",
  "lightning-strikes",
  "earthquakes",
  "gps-jamming",
  "ufo-sightings",
  "mcbroken",
  "satellites",
  "ukraine-air-raid-alerts",
];
