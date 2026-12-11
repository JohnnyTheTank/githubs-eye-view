import { compact, defineSource, point } from "../lib/define.ts";

/** Bidding zone code → [name, lon, lat] of a point in the neighbouring zone. */
const ZONES: Record<string, [string, number, number]> = {
  AT: ["Austria", 14.55, 47.6],
  BE: ["Belgium", 4.47, 50.6],
  CH: ["Switzerland", 8.23, 46.8],
  CZ: ["Czechia", 15.47, 49.8],
  DK_1: ["West Denmark", 9.2, 56.1],
  DK_2: ["East Denmark", 11.9, 55.5],
  FR: ["France", 2.4, 46.8],
  NL: ["Netherlands", 5.3, 52.2],
  NO_2: ["Southern Norway", 7.8, 58.9],
  PL: ["Poland", 19.2, 52],
  SE_4: ["Southern Sweden", 14.2, 56.3],
};

export default defineSource({
  id: "germany-electricity-flows",
  name: "Germany's electricity imports and exports",
  repo: "Soph/energy-import-export",
  category: "infrastructure",
  theme: "energy",
  description:
    "Electricity traded between Germany and a neighbouring bidding zone on the latest complete day (scheduled flows).",
  unit: "GWh net per day",
  color: "#ffe14d",
  license: "unspecified",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "data/index.json"));
    const month = index.months?.at(-1)?.month;
    if (!month) throw new Error("index.json: no months");
    const file = await ctx.json(ctx.raw(this.repo, "main", `data/${month}.json`));
    const day = file.days?.at(-1);
    if (!day?.borders) throw new Error(`${month}.json: no day with borders`);
    const time = new Date(`${day.date}T12:00:00Z`);
    if (!(Date.now() - time.getTime() < 14 * 86_400_000)) throw new Error(`stale: last day ${day.date}`);
    return compact(
      Object.entries(day.borders as Record<string, any>).map(([code, b]) => {
        const z = ZONES[code];
        if (!z) return undefined;
        const net: number = b.net_import_gwh;
        return point(z[1], z[2], {
          title: `Germany ↔ ${z[0]}`,
          value: Math.round(Math.abs(net) * 10) / 10,
          label: `Germany ${net >= 0 ? "imports" : "exports"} ${Math.abs(net).toFixed(1)} GWh net`,
          time: time.toISOString(),
          url: `https://github.com/${this.repo}`,
          extra: { import_gwh: b.import_gwh, export_gwh: b.export_gwh, mean_price_spread_eur: b.mean_spread },
        });
      }),
    );
  },
});
