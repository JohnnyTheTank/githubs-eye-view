/** Remembers since when each feature has been there, so the map can show what is new (ADR 0028). */
import type { GeoFeature } from "./define.ts";

/** What makes a feature the same one from one run to the next: its title and its first position. */
function keyOf(f: GeoFeature): string {
  let at: any = f.geometry.coordinates;
  while (Array.isArray(at[0])) at = at[0];
  return `${f.properties.title}|${at[0]},${at[1]}`;
}

/**
 * Takes `firstSeen` over from the previous result and gives `now` to features that result does not have. A feature
 * without `firstSeen` has been there for longer than we know; without a previous result that is all of them.
 */
export function markFirstSeen(features: GeoFeature[], previous: GeoFeature[] | undefined, now: string): GeoFeature[] {
  const known = new Map<string, string | undefined>();
  for (const f of previous ?? []) {
    const key = keyOf(f);
    const seen = f.properties.firstSeen;
    const before = known.get(key);
    // Several features can share a key: the oldest one counts, and "unknown" is the oldest of all.
    if (!known.has(key) || seen === undefined || (before !== undefined && seen < before)) known.set(key, seen);
  }
  return features.map((f) => {
    const { firstSeen: _, ...properties } = f.properties;
    const key = keyOf(f);
    const firstSeen = !previous ? undefined : known.has(key) ? known.get(key) : now;
    return { ...f, properties: firstSeen ? { ...properties, firstSeen } : properties };
  });
}
