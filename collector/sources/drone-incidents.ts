import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";
import { tally } from "./_air-space.ts";

const DAYS = 90;

export default defineSource({
  id: "drone-incidents",
  name: "Drone incidents",
  repo: "droneincidents/dataset",
  category: "society",
  theme: "flights",
  description:
    "Places with reported drone sightings, disruptions or attacks in the past 90 days, from a source-backed open dataset.",
  unit: "reports in 90 days",
  color: "#ff6ec7",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/incidents.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("incidents.geojson: no features");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const places = new Map<string, { lon: number; lat: number; name: string; items: any[]; exact: boolean }>();
    for (const f of fc.features) {
      const p = f.properties;
      if (!p?.date || p.date < since) continue;
      let c = f.geometry?.type === "Point" ? validLonLat(...(f.geometry.coordinates as [number, number])) : undefined;
      let name = String(p.place ?? p.country);
      let exact = true;
      if (!c) {
        // Reports without coordinates are placed on the town, or failing that the country.
        const bare = name.replace(/\b(Airport|region|Oblast|district|province|county)\b.*$/i, "").trim();
        const city = ctx.gaz.city(bare, p.countryCode);
        const place = city ?? ctx.gaz.country(p.countryCode);
        if (!place) continue;
        c = [place.lon, place.lat];
        exact = !!city;
        if (!city) name = `${place.name} (place not given)`;
      }
      const key = `${c[0].toFixed(1)},${c[1].toFixed(1)}`;
      const g = places.get(key) ?? { lon: c[0], lat: c[1], name, items: [], exact };
      g.items.push(p);
      places.set(key, g);
    }
    if (!places.size) throw new Error("no drone incident in the past 90 days");
    const out: GeoFeature[] = [];
    for (const g of places.values()) {
      g.items.sort((a, b) => b.date.localeCompare(a.date));
      const latest = g.items[0];
      out.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [g.lon, g.lat] },
        properties: {
          title: g.name,
          value: g.items.length,
          label: `${g.items.length} report${g.items.length === 1 ? "" : "s"}`,
          time: latest.date,
          url: latest.url,
          extra: {
            latest: String(latest.title).slice(0, 190),
            country: latest.country,
            kinds: tally(g.items.map((i) => i.category))
              .map(([k, n]) => `${k} ${n}`)
              .join(", "),
            location_precision: g.exact ? "about 10 km or town" : "country only",
          },
        },
      });
    }
    return out;
  },
});
