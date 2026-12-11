import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

type Week = Record<string, { countPlus?: number; countEggs?: number; countTotal?: number }>;

/** Monday of an ISO week given as "202649". */
function isoWeekStart(code: string): string {
  const year = Number(code.slice(0, 4));
  const week = Number(code.slice(4));
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86_400_000;
  return new Date(monday + (week - 1) * 7 * 86_400_000).toISOString();
}

export default defineSource({
  id: "tainan-mosquito-eggs",
  name: "Dengue mosquito eggs (Tainan)",
  repo: "kiang/tainan-ovitrap.nmbdcrc.tw",
  category: "nature",
  theme: "wildlife",
  description: "Aedes mosquito eggs counted this week in the egg traps of a village in Tainan, Taiwan.",
  unit: "eggs",
  color: "#d4ff3f",
  license: "unspecified",
  async collect(ctx) {
    // Counts are per village, so no trap addresses are read.
    const counts = await ctx.json<Record<string, Record<string, Week>> & { meta?: { latest?: string } }>(
      ctx.raw(this.repo, "master", "docs/json/count.json"),
    );
    const latest = counts.meta?.latest;
    if (!latest || !/^\d{6}$/.test(latest)) throw new Error("count.json: meta.latest missing");
    const villages = await ctx.json(ctx.raw(this.repo, "master", "raw/cunli.json"));
    if (!Array.isArray(villages?.features)) throw new Error("cunli.json: not a FeatureCollection");
    return compact(
      villages.features.map((f: any) => {
        const week = (counts[f.properties?.VILLCODE] as Record<string, Week> | undefined)?.[latest];
        if (!week) return undefined;
        let eggs = 0;
        let positive = 0;
        let traps = 0;
        for (const unit of Object.values(week)) {
          eggs += unit.countEggs ?? 0;
          positive += unit.countPlus ?? 0;
          traps += unit.countTotal ?? 0;
        }
        if (traps === 0) return undefined;
        const g = f.geometry;
        const ring = g.type === "MultiPolygon" ? g.coordinates[0][0] : g.coordinates[0];
        const [lon, lat] = ringCentroid(ring);
        const p = f.properties;
        return point(lon, lat, {
          title: `${p.VILLENG ?? p.VILLNAME} (${p.TOWNNAME})`,
          value: eggs,
          label: `${eggs} eggs`,
          time: isoWeekStart(latest),
          extra: { village: p.VILLNAME, district: p.TOWNNAME, traps, traps_with_eggs: positive, week: latest },
        });
      }),
    );
  },
});
