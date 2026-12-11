import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature } from "../lib/define.ts";
import { arcGeometry, distanceKm } from "./_air-space.ts";

/** Airport cities the gazetteer spells differently, lacks, or would match to a namesake. */
const AIRPORT: Record<string, string> = {
  Aalesund: "AES",
  Alexandria: "HBE",
  Asturias: "OVD",
  "Basel/Mulhouse": "BSL",
  Billund: "BLL",
  Castellon: "CDT",
  Cluj: "CLJ",
  "Cologne/Bonn": "CGN",
  Frankfurt: "FRA",
  Fuerteventura: "FUE",
  "Gran Canaria": "LPA",
  "Karlsruhe/Baden-Baden": "FKB",
  "Leeds/Bradford": "LBA",
  Madeira: "FNC",
  Malta: "MLA",
  Marrakech: "RAK",
  "Marsa Alam": "RMF",
  "Poprad/Tatry": "TAT",
  Santander: "SDR",
  Szczytno: "SZY",
  Tenerife: "TFS",
  Valencia: "VLC",
};

export default defineSource({
  id: "wizz-air-routes",
  name: "Wizz Air seats open to pass holders",
  repo: "markvincevarga/wizzair-aycf-availability",
  category: "transport",
  theme: "flights",
  description:
    "Routes Wizz Air currently offers to holders of its “All You Can Fly” flat-rate pass, from the latest daily check.",
  style: "line",
  color: "#ff4fa3",
  license: "MIT",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "data")).filter((f) =>
      /^\d{4}-\d\d-\d\dT.*\.csv$/.test(f.name),
    );
    // The folder holds one file per day since 2025; the API lists at most 1000 of them.
    const latest = files.at(-1);
    if (!latest || Date.now() - Date.parse(latest.name.slice(0, 10)) > 14 * 86_400_000)
      throw new Error("no recent availability file");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", latest.path)), ",");
    if (!rows.length || !("departure_from" in rows[0])) throw new Error("unexpected availability CSV");
    const place = (name: string): [number, number] | undefined => {
      const c = AIRPORT[name] ? ctx.gaz.airport(AIRPORT[name]) : ctx.gaz.city(name);
      return c ? [c.lon, c.lat] : undefined;
    };
    const seen = new Map<string, { from: string; to: string; both: boolean }>();
    for (const r of rows) {
      const [from, to] = [r.departure_from, r.departure_to];
      if (!from || !to) continue;
      const key = [from, to].sort().join("|");
      const e = seen.get(key);
      if (!e) seen.set(key, { from, to, both: false });
      else if (e.from !== from) e.both = true;
    }
    const out: GeoFeature[] = [];
    for (const { from, to, both } of seen.values()) {
      const a = place(from);
      const b = place(to);
      // Wizz Air is a medium-haul airline: anything longer means a city name was matched wrongly.
      if (!a || !b || distanceKm(a, b) > 6000 || distanceKm(a, b) < 50) continue;
      out.push({
        type: "Feature",
        geometry: arcGeometry(a, b),
        properties: {
          title: `${from} ${both ? "↔" : "→"} ${to}`,
          time: latest.name.slice(0, 10),
          extra: { distance_km: Math.round(distanceKm(a, b)), both_directions: both },
        },
      });
    }
    return out;
  },
});
