import { compact, defineSource, num, point } from "../lib/define.ts";

const STATUS: Record<string, number> = { "BELOW WARNING LEVEL": 0, "WARNING LEVEL": 1, "DANGER LEVEL": 2 };

export default defineSource({
  id: "nepal-river-levels",
  name: "River gauges in Nepal",
  repo: "prasidupadhya/nepal-hazard-map",
  category: "nature",
  theme: "weather",
  description: "Latest water level at a river gauge of Nepal's hydrology department, compared with its warning level.",
  unit: "0 = below warning, 1 = warning, 2 = danger",
  color: "#34e4ea",
  license:
    "Data belongs to the Department of Hydrology and Meteorology (DHM), Government of Nepal, via the BIPAD portal; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/latest.json"));
    if (!Array.isArray(d?.rivers)) throw new Error("latest.json has no rivers array");
    return compact(
      d.rivers.map((r: any) => {
        const level = num(r.level);
        if (level === undefined) return undefined;
        const status = String(r.status ?? "").toUpperCase();
        return point(r.ll?.[0], r.ll?.[1], {
          title: r.name,
          value: STATUS[status] ?? (status.includes("DANGER") ? 2 : status.includes("BELOW") ? 0 : 1),
          label: `${level} m`,
          time: r.at,
          extra: {
            basin: r.basin ?? null,
            status: status.toLowerCase() || null,
            trend: String(r.trend ?? "").toLowerCase() || null,
            warning_level_m: num(r.warn) ?? null,
            danger_level_m: num(r.danger) ?? null,
          },
        });
      }),
    );
  },
});
