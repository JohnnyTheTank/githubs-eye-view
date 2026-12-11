import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "jersey-recycling-points",
  name: "Recycling points in Jersey",
  repo: "glitchjsy/opendata-downloads",
  category: "society",
  theme: "environment",
  description: "A public recycling point on the island of Jersey and what it takes.",
  unit: "kinds of material",
  color: "#06d6a0",
  license: "unspecified",
  cadence: "static",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "data/recycling/recycling.csv")));
    if (rows.length < 20 || !("latitude" in rows[0]) || !("services" in rows[0]))
      throw new Error("recycling.csv: unexpected columns");
    return compact(
      rows.map((r) => {
        const takes = r.services
          .split(",")
          .filter(Boolean)
          .map((s) => s.toLowerCase().replace(/_/g, " "));
        return point(num(r.longitude), num(r.latitude), {
          title: r.location,
          value: takes.length,
          label: takes.length === 1 ? "1 material" : `${takes.length} materials`,
          extra: { takes: takes.join(", ") || null, parish: r.parish || null },
        });
      }),
    );
  },
});
