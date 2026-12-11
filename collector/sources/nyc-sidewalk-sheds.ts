import { compact, defineSource, num, point } from "../lib/define.ts";

const LONGEST = 3000;

export default defineSource({
  id: "nyc-sidewalk-sheds",
  name: "Sidewalk sheds in New York City",
  repo: "joshgreenman1973/nyc-sidewalk-sheds",
  category: "society",
  theme: "culture",
  description:
    "A sidewalk shed (the scaffolding roof over a pavement) standing in New York City, sized by how long it has been up; the 3,000 oldest.",
  unit: "days standing",
  color: "#2ee6a6",
  license: "unspecified",
  async collect(ctx) {
    const sheds = await ctx.json(ctx.raw(this.repo, "main", "data/sheds.json"));
    if (!Array.isArray(sheds) || !sheds.length || !("days" in sheds[0]))
      throw new Error("sheds.json: unexpected format");
    // Street addresses, owners and building numbers stay behind: the neighbourhood is enough.
    return compact(
      sheds
        .sort((a: any, b: any) => b.days - a.days)
        .slice(0, LONGEST)
        .map((s: any) => {
          const days = num(s.days);
          if (days === undefined) return undefined;
          const years = (days / 365.25).toFixed(1);
          return point(s.lon, s.lat, {
            title: `Sidewalk shed in ${s.nta || s.boro}`,
            value: days,
            label: days >= 365 ? `up for ${years} years` : `up for ${days} days`,
            extra: {
              borough: s.boro ?? null,
              first_permit: s.first ?? null,
              permit_expires: s.exp ?? null,
              facade_inspection: s.fisp ?? null,
              complaints_311: s.complaints ?? null,
            },
          });
        }),
    );
  },
});
