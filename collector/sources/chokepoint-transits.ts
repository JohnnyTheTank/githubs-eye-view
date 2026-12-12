import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Approximate position of each strait or canal (public geography), keyed by the IMF PortWatch id. */
const AT: Record<string, [lon: number, lat: number]> = {
  chokepoint1: [32.35, 30.45], // Suez Canal
  chokepoint3: [29.05, 41.12], // Bosporus
  chokepoint4: [43.33, 12.58], // Bab el-Mandeb
  chokepoint5: [101.2, 2.4], // Malacca
  chokepoint6: [56.4, 26.57], // Hormuz
  chokepoint7: [18.5, -34.8], // Cape of Good Hope
  chokepoint8: [-5.6, 35.96], // Gibraltar
  chokepoint11: [119.8, 24.4], // Taiwan Strait
};

export default defineSource({
  id: "chokepoint-transits",
  name: "Ships through the great straits",
  repo: "readingthenarrows/Narrows",
  category: "transport",
  theme: "ships",
  description:
    "Ships that passed each major strait or canal on the latest reported day (IMF PortWatch, from AIS), with the weekly average.",
  unit: "ships per day",
  color: "#ff7a00",
  license: "Data under its source's terms (citation required), source: IMF PortWatch; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/clean/portwatch_straits.csv")), ",");
    const by = new Map<string, Record<string, string>[]>();
    for (const r of rows) {
      if (!by.has(r.portid)) by.set(r.portid, []);
      by.get(r.portid)?.push(r);
    }
    return compact(
      [...by].map(([id, list]) => {
        const at = AT[id];
        if (!at) return undefined;
        list.sort((a, b) => a.date.localeCompare(b.date));
        const last = list[list.length - 1];
        const week = list.slice(-7);
        const avg = Math.round(week.reduce((s, r) => s + (num(r.n_total) ?? 0), 0) / week.length);
        const n = num(last.n_total);
        return point(at[0], at[1], {
          title: last.strait,
          value: n,
          label: `${n} ships`,
          time: last.date,
          url: "https://portwatch.imf.org",
          extra: {
            average_7_days: avg,
            tankers: num(last.n_tanker) ?? null,
            container_ships: num(last.n_container) ?? null,
            dry_bulk: num(last.n_dry_bulk) ?? null,
          },
        });
      }),
    );
  },
});
