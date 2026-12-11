import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "salish-sea-large-ships",
  name: "Big ships in the San Juan Islands",
  repo: "dsleaf1/Vessel-Traffic",
  category: "transport",
  theme: "ships",
  description:
    "Last position today of each large cargo ship, tanker or towing tug seen in the shipping lanes off Washington's San Juan Islands.",
  unit: "knots",
  color: "#8affc1",
  license: "unspecified",
  async collect(ctx) {
    const vessels = await ctx.json<Record<string, any>>(ctx.raw(this.repo, "main", "data/static/vessels.json"));
    const latest = new Map<string, Record<string, string>>();
    // Yesterday and today (UTC), so the layer is not empty just after midnight.
    for (const back of [1, 0]) {
      const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
      const path = `data/positions/${day.slice(0, 4)}/${day.slice(5, 7)}/${day}.csv`;
      const text = await ctx.text(ctx.raw(this.repo, "main", path)).catch(() => undefined);
      if (!text) continue;
      for (const r of parseCsv(text, ",")) latest.set(r.mmsi, r);
    }
    if (latest.size === 0) throw new Error("no position file for today or yesterday");
    return compact(
      [...latest.values()].map((r) => {
        const v = vessels[r.mmsi] ?? {};
        const sog = num(r.sog);
        return point(r.lon, r.lat, {
          title: String(v.name ?? "").trim() || `MMSI ${r.mmsi}`,
          value: sog,
          label: sog !== undefined ? `${sog} kn` : undefined,
          time: r.time_utc,
          extra: {
            destination: v.destination || null,
            length_m: (v.dimension?.A ?? 0) + (v.dimension?.B ?? 0) || null,
            ship_type_code: v.type || null,
            mmsi: r.mmsi,
          },
        });
      }),
    );
  },
});
