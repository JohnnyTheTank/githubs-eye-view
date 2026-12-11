import { defineSource, type GeoFeature, num, validLonLat } from "../lib/define.ts";
import { notamTime, scrubContacts } from "./_air-space.ts";

export default defineSource({
  id: "south-africa-notams",
  name: "South African aviation notices",
  repo: "Murdock011/notam-kml",
  category: "infrastructure",
  theme: "flights",
  description:
    "A place in South African airspace with notices to pilots (NOTAMs) in force, from the national civil aviation summary.",
  unit: "notices",
  color: "#ffa63d",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "docs/notams.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("notams.geojson: no features");
    if (Date.now() - Date.parse(fc.generated_at) > 14 * 86_400_000) throw new Error("notams.geojson is stale");
    const places = new Map<string, { lon: number; lat: number; items: any[] }>();
    for (const f of fc.features) {
      const p = f.properties;
      const c = validLonLat(p?.centre_lon, p?.centre_lat);
      const to = notamTime(p?.valid_to);
      if (!c || (to && to.getTime() < Date.now())) continue;
      const key = `${c[0].toFixed(3)},${c[1].toFixed(3)}`;
      const place = places.get(key) ?? { lon: c[0], lat: c[1], items: [] };
      place.items.push(p);
      places.set(key, place);
    }
    const out: GeoFeature[] = [];
    for (const place of places.values()) {
      const first = place.items[0];
      const ap = ctx.gaz.airport(first.location);
      const near = ap && Math.abs(ap.lon - place.lon) < 0.1 && Math.abs(ap.lat - place.lat) < 0.1;
      // The summary repeats the next notice's number at the end of each text.
      const text = scrubContacts(String(first.text ?? "").replace(/\s*[A-Z]\d{4}\/\d{2}\s*$/, ""));
      out.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [place.lon, place.lat] },
        properties: {
          title: near ? ap.name : `Notice area in ${first.location}`,
          value: place.items.length,
          label: `${place.items.length} notice${place.items.length === 1 ? "" : "s"}`,
          time: fc.generated_at,
          extra: {
            flight_region_or_airport: first.location,
            radius_nm: num(first.radius_nm) ?? null,
            first: `${first.id}: ${text.slice(0, 180)}`,
          },
        },
      });
    }
    return out;
  },
});
