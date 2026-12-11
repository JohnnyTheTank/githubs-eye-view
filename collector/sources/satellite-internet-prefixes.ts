import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "satellite-internet-prefixes",
  name: "Satellite internet IP blocks",
  repo: "ipanalytics/Sat-geoip",
  category: "infrastructure",
  theme: "internet",
  description:
    "Number of IP address blocks of satellite internet operators (Starlink, Viasat, HughesNet …) geolocated to each city.",
  unit: "IP prefixes",
  color: "#9d7bff",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(
      await ctx.text(ctx.raw(this.repo, "main", "outputs/sat-geoip-prefixes.csv"), { maxBytes: 60_000_000 }),
    );
    if (!rows.length || !("geoip_city" in rows[0])) throw new Error("unexpected Sat-geoip CSV");
    const groups = new Map<string, { cc: string; region: string; city: string; n: number; ops: Map<string, number> }>();
    for (const r of rows) {
      if (!r.geoip_country) continue;
      const key = `${r.geoip_country}|${r.geoip_region}|${r.geoip_city}`;
      const g = groups.get(key) ?? {
        cc: r.geoip_country,
        region: r.geoip_region,
        city: r.geoip_city,
        n: 0,
        ops: new Map(),
      };
      g.n++;
      g.ops.set(r.operator, (g.ops.get(r.operator) ?? 0) + 1);
      groups.set(key, g);
    }
    // Resolve each (country, region, city) to a place, then merge everything that lands on the same place.
    const merged = new Map<string, { title: string; lon: number; lat: number; n: number; ops: Map<string, number> }>();
    for (const g of groups.values()) {
      // Regions are ISO 3166-2 ("US-TX"); for the US the suffix matches the gazetteer's admin1.
      const admin1 = g.cc === "US" ? g.region.split("-")[1] : undefined;
      const city = g.city ? ctx.gaz.city(g.city, g.cc, admin1) : undefined;
      // Small towns are not in the gazetteer: fall back to the US state, then the country.
      const state = !city && admin1 ? ctx.gaz.usState(admin1) : undefined;
      const place = city ?? state ?? ctx.gaz.country(g.cc);
      if (!place) continue;
      const key = `${place.lon},${place.lat}`;
      const m = merged.get(key) ?? {
        title: city ? `${city.name}, ${g.cc}` : state ? `${state.name} (other towns)` : `${place.name} (city unknown)`,
        lon: place.lon,
        lat: place.lat,
        n: 0,
        ops: new Map<string, number>(),
      };
      m.n += g.n;
      for (const [o, n] of g.ops) m.ops.set(o, (m.ops.get(o) ?? 0) + n);
      merged.set(key, m);
    }
    const out: (GeoFeature | undefined)[] = [];
    for (const m of merged.values()) {
      const ops = [...m.ops.entries()].sort((a, b) => b[1] - a[1]);
      out.push(
        point(m.lon, m.lat, {
          title: m.title,
          value: m.n,
          label: `${m.n} prefix${m.n === 1 ? "" : "es"}`,
          extra: { operators: ops.map(([o, n]) => `${o} ${n}`).join(", ") },
        }),
      );
    }
    return compact(out);
  },
});
