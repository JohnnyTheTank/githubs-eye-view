import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "astronauts-in-space",
  name: "People in space, by home country",
  repo: "corquaid/international-space-station-APIs",
  category: "transport",
  theme: "space",
  description: "How many people from each country are in orbit right now.",
  unit: "people in space",
  color: "#ffffff",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "JSON/people-in-space.json"));
    if (!Array.isArray(d.people) || !d.people.length) throw new Error("people-in-space.json: no people");
    const countries = new Map<string, any[]>();
    for (const p of d.people) {
      const list = countries.get(p.country) ?? [];
      list.push(p);
      countries.set(p.country, list);
    }
    return compact(
      [...countries].map(([name, list]) => {
        const c = ctx.gaz.country(list[0].flag_code) ?? ctx.gaz.country(name);
        if (!c) return undefined;
        return point(c.lon, c.lat, {
          title: c.name,
          value: list.length,
          label: `${list.length} in space`,
          extra: {
            // Crew members are public figures, named by their space agencies.
            people: list.map((p) => p.name).join(", "),
            spacecraft: [...new Set(list.map((p) => p.spacecraft))].join(", "),
            aboard_iss: list.filter((p) => p.iss).length,
            longest_this_trip_days: Math.max(...list.map((p) => p.days_in_space ?? 0)),
          },
        });
      }),
    );
  },
});
