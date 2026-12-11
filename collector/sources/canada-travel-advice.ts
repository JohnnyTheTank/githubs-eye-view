import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "canada-travel-advice",
  name: "Canadian travel advice",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "security",
  description:
    "A country for which the Canadian government advises more than normal care: level 1 (high caution) to 3 (avoid all travel).",
  unit: "advice level 1–3",
  color: "#fb7185",
  license: "OGL-Canada-2.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/canada.json"));
    const list = Object.values<any>(d?.countries ?? {});
    if (list.length === 0) throw new Error("canada.json: no countries");
    return compact(
      list.map((a) => {
        const c = ctx.gaz.country(a.iso) ?? ctx.gaz.country(a.name);
        if (!c || !(a.level >= 1)) return undefined;
        return point(c.lon, c.lat, {
          title: a.name,
          value: a.level,
          label: a.advisory,
          time: a.updated,
          url: a.link,
          key: a.iso,
          extra: { only_parts_of_the_country: a.regional ? "yes" : null },
        });
      }),
    );
  },
});
