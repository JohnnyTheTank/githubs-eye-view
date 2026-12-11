export type Category = "nature" | "transport" | "infrastructure" | "society";

export interface ManifestEntry {
  id: string;
  name: string;
  repo: string;
  category: Category;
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

export const CATEGORIES: Record<Category, { label: string; color: string; icon: string }> = {
  nature: { label: "Nature & environment", color: "#3ee6a6", icon: "◐" },
  transport: { label: "Planes, ships & transport", color: "#5cb8ff", icon: "✈" },
  infrastructure: { label: "Infrastructure & economy", color: "#ffb347", icon: "◈" },
  society: { label: "Society, health & oddities", color: "#ff5fa2", icon: "◉" },
};

/**
 * Layers switched on for first-time visitors and by the "Highlights" button.
 * Ids that do not exist (or have no data) are skipped silently.
 */
export const FEATURED: string[] = [
  "japan-bear-sightings",
  "antarctic-icebergs",
  "whale-sightings",
  "lightning-strikes",
  "usgs-earthquakes",
  "mcbroken",
  "gps-jamming",
  "merchant-ship-attacks",
  "ufo-sightings",
  "satellites",
  "cloudflare-pops",
  "germany-power-outages",
  "ukraine-air-raid-alerts",
  "internet-disruptions",
  "aida-cruise-ships",
  "bike-share-stations",
  "flown-flight-tracks",
  "world-cargo-ships",
  "world-passenger-ships",
];
