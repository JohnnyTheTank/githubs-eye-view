import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-lake-levels",
  name: "Lake and reservoir levels (US)",
  repo: "issbguru-png/lakelevelfinder",
  category: "nature",
  theme: "weather",
  description: "A US lake or reservoir with its latest level, sized by how full it is where the agency says so.",
  unit: "% full",
  color: "#00b4d8",
  license: "unspecified",
  async collect(ctx) {
    const [lakes, current] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/ref/lakes.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/current.json")),
    ]);
    if (!Array.isArray(lakes) || typeof current !== "object") throw new Error("unexpected file format");
    const cutoff = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      lakes.map((l: any) => {
        const c = current[l.id];
        if (!c || String(c.reading_at ?? "") < cutoff) return undefined;
        const pct = num(c.pct_full);
        const vs = num(c.vs_full_pool_ft);
        const label =
          pct !== undefined
            ? `${Math.round(pct)}% full`
            : vs !== undefined
              ? `${Math.abs(vs)} ft ${vs < 0 ? "below" : "above"} full pool`
              : `${c.elev_ft} ft`;
        return point(l.lon, l.lat, {
          title: `${l.name}, ${l.state}`,
          value: pct,
          label,
          time: c.reading_at,
          extra: {
            elevation_ft: num(c.elev_ft) ?? null,
            full_pool_ft: num(c.full_pool_ft) ?? null,
            change_7_days_ft: num(c.change_7d_ft) ?? null,
            change_30_days_ft: num(c.change_30d_ft) ?? null,
            trend: c.trend ?? null,
          },
        });
      }),
    );
  },
});
