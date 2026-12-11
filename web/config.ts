import type { Theme } from "../collector/lib/themes.ts";

export type Category = "nature" | "transport" | "infrastructure" | "society";

export interface ManifestEntry {
  id: string;
  name: string;
  repo: string;
  category: Category;
  theme: Theme;
  description: string;
  style: "point" | "heat" | "line" | "fill";
  color?: string;
  unit?: string;
  license?: string;
  count: number;
  status: "ok" | "empty" | "error";
  error?: string;
  updatedAt: string | null;
  checkedAt: string;
}

export interface Manifest {
  generatedAt: string;
  sources: ManifestEntry[];
}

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
  "world-cargo-ships",
  "japan-bear-sightings",
  "antarctic-icebergs",
  "whale-sightings",
  "lightning-strikes",
  "usgs-earthquakes",
  "gps-jamming",
  "ufo-sightings",
  "mcbroken",
  "satellites",
  "ukraine-air-raid-alerts",
];
