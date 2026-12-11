/** What counts as new on the map (docs/features/whats-new.md). Shared by the build and the web app. */
import type { Feature } from "./mapdata.ts";

/** "New since yesterday", with room for a daily run that starts late. */
export const FRESH_HOURS = 36;
/** A dataset with more than this share of new features is live data (ships, flights): "new" says nothing there. */
export const LIVE_SHARE = 0.6;

/** One flag per feature of one dataset: first seen within the last FRESH_HOURS. */
export function freshFlags(features: Feature[], now: number): boolean[] {
  const flags = features.map((f) => now - Date.parse(f.properties?.firstSeen ?? "") < FRESH_HOURS * 3_600_000);
  const live = flags.filter(Boolean).length > features.length * LIVE_SHARE;
  return live ? flags.map(() => false) : flags;
}
