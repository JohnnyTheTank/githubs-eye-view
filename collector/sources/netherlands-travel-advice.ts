import { compact, defineSource, point } from "../lib/define.ts";

const LEVELS: Record<string, number> = { geel: 2, oranje: 3, rood: 4 };

export default defineSource({
  id: "netherlands-travel-advice",
  name: "Dutch travel advice",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "security",
  description:
    "A country for which the Dutch government advises care or no travel: yellow is level 2, orange 3, red 4.",
  unit: "advice level 2–4",
  color: "#f97316",
  license: "CC0-1.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/netherlands.json"));
    const list = Object.values<any>(d?.countries ?? {});
    if (list.length === 0) throw new Error("netherlands.json: no countries");
    return compact(
      list.map((a) => {
        const level = LEVELS[a.colour];
        const c = ctx.gaz.country(a.iso) ?? ctx.gaz.country(a.name);
        if (!c || !level) return undefined;
        return point(c.lon, c.lat, {
          title: a.name,
          value: level,
          label: a.advice,
          time: a.updated,
          url: a.link,
          key: a.iso,
          extra: { only_parts_of_the_country: a.regional ? "yes" : null },
        });
      }),
    );
  },
});
