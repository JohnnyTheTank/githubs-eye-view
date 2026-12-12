import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS = 30;

export default defineSource({
  id: "alagoas-fire-calls",
  name: "Alagoas fire brigade call-outs",
  repo: "ajtga/fire-incidents",
  category: "society",
  theme: "hazards",
  description: "Fires attended by the fire brigade of Alagoas, Brazil, in the past 30 days, counted per municipality.",
  unit: "fires (30 days)",
  color: "#ff7b00",
  license:
    "ODbL 1.0, source: Corpo de Bombeiros Militar de Alagoas (CBMAL), geocoding © OpenStreetMap contributors; code GPL-3.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/cbmal_fire_incidents.csv")), ",").filter(
      (r) => /^\d{4}-\d{2}-\d{2}$/.test(r.data),
    );
    const newest =
      rows
        .map((r) => r.data)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("cbmal_fire_incidents.csv: no dated rows");
    const since = new Date(Date.parse(newest) - DAYS * 86_400_000).toISOString().slice(0, 10);
    // Individual incidents carry street addresses, so only municipal totals are kept.
    interface Town {
      n: number;
      lat: number[];
      lon: number[];
      kinds: Map<string, number>;
      last: string;
    }
    const towns = new Map<string, Town>();
    for (const r of rows) {
      if (r.data < since || !r.cidade) continue;
      const t: Town = towns.get(r.cidade) ?? { n: 0, lat: [], lon: [], kinds: new Map(), last: "" };
      t.n++;
      const lat = num(r.latitude);
      const lon = num(r.longitude);
      // Alagoas lies within these bounds; geocoder misses elsewhere are not used for the position.
      if (lat !== undefined && lon !== undefined && lat > -10.6 && lat < -8.7 && lon > -38.3 && lon < -35) {
        t.lat.push(lat);
        t.lon.push(lon);
      }
      const kind = r.detalhe.split(" - ")[0].trim();
      t.kinds.set(kind, (t.kinds.get(kind) ?? 0) + 1);
      if (r.data > t.last) t.last = r.data;
      towns.set(r.cidade, t);
    }
    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    return compact(
      [...towns.entries()].map(([name, t]) => {
        if (t.lat.length === 0) return undefined;
        const kinds = [...t.kinds.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
        return point(Math.round(median(t.lon) * 100) / 100, Math.round(median(t.lat) * 100) / 100, {
          title: name,
          value: t.n,
          label: `${t.n} fire${t.n === 1 ? "" : "s"}`,
          time: t.last,
          extra: { types_pt: kinds.map(([k, n]) => `${k} (${n})`).join(", ") },
        });
      }),
    );
  },
});
