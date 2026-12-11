/**
 * The manifest (data/manifest.json): one entry per source. Shared by the collector, the build and the
 * web app, so it must stay free of DOM and Node APIs.
 */
import type { Category, LayerStyle } from "./define.ts";
import type { Theme } from "./themes.ts";

export interface ManifestEntry {
  id: string;
  name: string;
  repo: string;
  category: Category;
  theme: Theme;
  description: string;
  style: LayerStyle;
  color?: string;
  unit?: string;
  license?: string;
  count: number;
  status: "ok" | "empty" | "error" | "held";
  error?: string;
  /** When this source last produced data. */
  updatedAt: string | null;
  /** When the collector last tried. */
  checkedAt: string;
  /** When what the source reads last changed in its repository (ADR 0025). */
  upstreamAt?: string | null;
  /** Start of the current series of failed runs; only when status = error. */
  failingSince?: string;
  /** Since when a collapsed result is held back, and how many features it had; only when status = held. */
  heldSince?: string;
  heldCount?: number;
}

export interface Manifest {
  /** Time of the last run over all sources; a partial run keeps it. */
  generatedAt: string;
  sources: ManifestEntry[];
}

/** A source whose upstream data has not changed for this long is marked as stale. */
export const STALE_DAYS = 30;

export function isOutdated(upstreamAt: string | null | undefined, now: number): boolean {
  return !!upstreamAt && now - Date.parse(upstreamAt) > STALE_DAYS * 86_400_000;
}
