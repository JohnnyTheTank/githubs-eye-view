import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";

/**
 * Markets [lon, lat] from well-known city coordinates. The Baghdad entries are the city's main currency markets
 * (Kifah St, Harithiya, Samawal St, Karrada, Shorja), placed at those districts; "babil" is the province, shown at Hillah.
 */
const MARKETS: Record<string, { name: string; c: [number, number] }> = {
  baghdad_generic: { name: "Baghdad", c: [44.3661, 33.3152] },
  baghdad_kifah: { name: "Baghdad – Kifah Street", c: [44.414, 33.337] },
  baghdad_harithiya: { name: "Baghdad – Harithiya", c: [44.36, 33.317] },
  baghdad_samawal: { name: "Baghdad – Samawal Street", c: [44.397, 33.336] },
  baghdad_karrada: { name: "Baghdad – Karrada", c: [44.43, 33.3] },
  baghdad_shorja: { name: "Baghdad – Shorja", c: [44.392, 33.341] },
  erbil: { name: "Erbil", c: [44.0092, 36.1911] },
  basra: { name: "Basra", c: [47.7804, 30.5085] },
  babil: { name: "Babil", c: [44.43, 32.48] },
  hillah: { name: "Hillah", c: [44.4196, 32.4637] },
  diwaniyah: { name: "Diwaniyah", c: [44.9255, 31.9929] },
  amarah: { name: "Amarah", c: [47.1448, 31.8356] },
  samawah: { name: "Samawah", c: [45.2806, 31.3099] },
  ramadi: { name: "Ramadi", c: [43.3078, 33.4206] },
  rutba: { name: "Rutba", c: [40.2848, 33.0381] },
  nasiriyah: { name: "Nasiriyah", c: [46.2575, 31.0439] },
  tikrit: { name: "Tikrit", c: [43.6782, 34.6071] },
  kut: { name: "Kut", c: [45.8182, 32.5128] },
  samarra: { name: "Samarra", c: [43.8743, 34.1959] },
  baqubah: { name: "Baqubah", c: [44.6434, 33.7466] },
  halabja: { name: "Halabja", c: [45.9861, 35.1778] },
};

const DAYS = 14;

export default defineSource({
  id: "iraq-dollar-rate",
  name: "Iraq parallel-market dollar rate",
  repo: "HusseinKh90/Iraq-parallel-exchange-rate",
  category: "society",
  theme: "economy",
  description:
    "Latest street-market price of one US dollar in Iraqi dinars in an Iraqi city, from local exchange channels.",
  unit: "IQD per US dollar",
  color: "#2a9d8f",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/consensus_city_day.csv")));
    if (!rows.length || !("consensus_close" in rows[0]) || !("city" in rows[0])) {
      throw new Error("consensus_city_day.csv: unexpected columns");
    }
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (r.date < since || !MARKETS[r.city]) continue;
      const prev = latest.get(r.city);
      if (!prev || r.date >= prev.date) latest.set(r.city, r);
    }
    const out: GeoFeature[] = [];
    for (const [city, r] of latest) {
      const m = MARKETS[city];
      const close = num(r.consensus_close);
      if (!close) continue;
      const f = point(m.c[0], m.c[1], {
        title: m.name,
        value: close,
        label: `${close.toLocaleString("en-US")} IQD`,
        time: new Date(r.date).toISOString(),
        extra: {
          date: r.date,
          open: num(r.consensus_open) ?? null,
          sources: num(r.n_used) ?? null,
          spread_pct: num(r.spread_pct) ?? null,
        },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
