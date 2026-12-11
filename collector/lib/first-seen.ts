/** Remembers since when each feature has been there, so the map can show what is new (ADR 0028). */
import type { GeoFeature } from "./define.ts";

/**
 * What a feature can be recognised by in the next run: the key its source gave it, and its title with its first
 * position.
 */
function namesOf(f: GeoFeature): string[] {
  let at: any = f.geometry.coordinates;
  while (Array.isArray(at[0])) at = at[0];
  const look = `look:${f.properties.title}|${at[0]},${at[1]}`;
  return f.properties.key === undefined ? [look] : [`key:${f.properties.key}`, look];
}

/**
 * Takes `firstSeen` over from the previous result and gives `now` to features that result does not have. A feature
 * without `firstSeen` has been there for longer than we know; without a previous result that is all of them.
 */
export function markFirstSeen(features: GeoFeature[], previous: GeoFeature[] | undefined, now: string): GeoFeature[] {
  const known = new Map<string, string | undefined>();
  for (const f of previous ?? []) {
    const seen = f.properties.firstSeen;
    for (const name of namesOf(f)) {
      const before = known.get(name);
      // Several features can share a name: the oldest one counts, and "unknown" is the oldest of all.
      if (!known.has(name) || seen === undefined || (before !== undefined && seen < before)) known.set(name, seen);
    }
  }
  // A source that has only just started to give keys may sample differently too: nothing is dated that time.
  const comparable = previous?.some((f) => f.properties.key !== undefined) || !features.some((f) => f.properties.key);
  return features.map((f) => {
    const { firstSeen: _, ...properties } = f.properties;
    const name = namesOf(f).find((n) => known.has(n));
    const firstSeen = name ? known.get(name) : previous && comparable ? now : undefined;
    return { ...f, properties: firstSeen ? { ...properties, firstSeen } : properties };
  });
}
