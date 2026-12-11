import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "gujarat-blood-stock",
  name: "Blood stock in Gujarat",
  repo: "parthmadlani/Hemzo",
  category: "society",
  theme: "health",
  description: "Units of blood and red cells in stock at the blood banks of a district in Gujarat, India (eRaktKosh).",
  unit: "units in stock",
  color: "#e5383b",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json(ctx.raw(this.repo, "main", "web/data/forecast.json"));
    if (!Array.isArray(data?.districts) || !data?.meta?.data_through) {
      throw new Error("forecast.json: unexpected shape");
    }
    return compact(
      data.districts.map((d: any) => {
        // Only the observed stock is used, not the project's own forecast.
        const byGroup = new Map<string, number>();
        for (const groups of Object.values<any>(d.components ?? {})) {
          for (const [group, s] of Object.entries<any>(groups)) {
            byGroup.set(group, (byGroup.get(group) ?? 0) + (num(s.units) ?? 0));
          }
        }
        const total = [...byGroup.values()].reduce((a, b) => a + b, 0);
        if (!byGroup.size) return undefined;
        return point(d.lon, d.lat, {
          title: `${d.name} district`,
          value: total,
          label: `${total} units`,
          time: data.meta.data_through,
          extra: { blood_banks: d.banks, ...Object.fromEntries([...byGroup].map(([g, n]) => [g, n])) },
        });
      }),
    );
  },
});
