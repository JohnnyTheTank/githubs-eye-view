import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "sbc-reservoirs",
  name: "Santa Barbara reservoir levels",
  repo: "raylas/sbc-reservoirs-history",
  category: "nature",
  theme: "weather",
  description: "Latest water surface elevation of each reservoir in Santa Barbara County, California.",
  unit: "ft above sea level",
  color: "#3fa9f5",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<any[]>(ctx.raw(this.repo, "main", "reservoirs.json"));
    if (!Array.isArray(d)) throw new Error("reservoirs.json is not an array");
    return compact(
      d.map((r) => {
        const [lon, lat] = r.coordinates ?? [];
        // Values above 1000 come as strings with a thousands separator: "1,394.99".
        const v = num(String(r.last_value).replace(/,/g, ""));
        return point(lon, lat, {
          title: r.name,
          value: v,
          label: v !== undefined ? `${v} ${r.unit ?? "ft"}` : undefined,
          time: typeof r.time === "number" ? new Date(r.time * 1000).toISOString() : undefined,
          extra: pick(r, ["sensor", "type", "unit"]),
        });
      }),
    );
  },
});
