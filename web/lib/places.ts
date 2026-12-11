/** Place search through Photon (ADR 0033): the request, and what comes back as list entries. */

export const PHOTON = "https://photon.komoot.io/api/";

export interface Place {
  label: string;
  /** Where it is: town, region and country, without repeats. */
  detail: string;
  center: [number, number];
  /** West, south, east, north: the camera fits this when it is there. */
  bbox?: [number, number, number, number];
  zoom: number;
}

/**
 * In English, like the site. Photon matches only the names of the language asked for: in German, "Eiffel Tower" misses
 * Paris. English still finds local names such as "München".
 */
export function photonUrl(query: string, limit = 6): string {
  return `${PHOTON}?${new URLSearchParams({ q: query.trim(), limit: String(limit), lang: "en" })}`;
}

/** How close the camera goes when there is no extent, by what kind of thing it is. */
export function zoomFor(key: string | undefined, value: string | undefined): number {
  if (key === "place") {
    if (value === "country" || value === "continent") return 4;
    if (value === "state" || value === "region" || value === "province") return 6;
    if (value === "county" || value === "district" || value === "island") return 8;
    if (value === "city") return 10;
    if (value === "town") return 11;
    return 13;
  }
  if (key === "boundary") return 9;
  if (key === "highway") return 15;
  return 16;
}

export function parsePhoton(json: unknown): Place[] {
  const features = (json as { features?: any[] })?.features;
  if (!Array.isArray(features)) return [];
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const f of features) {
    const p = f?.properties ?? {};
    const c = f?.geometry?.coordinates;
    if (!p.name || !Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
    const parts: string[] = [];
    for (const part of [p.city, p.state, p.country]) {
      if (typeof part === "string" && part && part !== p.name && !parts.includes(part)) parts.push(part);
    }
    const detail = parts.join(", ");
    const id = `${p.name}|${detail}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const e = p.extent;
    // Photon gives the extent as west, north, east, south.
    const bbox: Place["bbox"] =
      Array.isArray(e) && e.length === 4 && e.every(Number.isFinite) && (e[0] !== e[2] || e[1] !== e[3])
        ? [e[0], e[3], e[2], e[1]]
        : undefined;
    places.push({
      label: p.name,
      detail,
      center: [c[0], c[1]],
      ...(bbox && { bbox }),
      zoom: zoomFor(p.osm_key, p.osm_value),
    });
  }
  return places;
}
