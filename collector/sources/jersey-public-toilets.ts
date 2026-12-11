import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "jersey-public-toilets",
  name: "Public toilets in Jersey",
  repo: "glitchjsy/opendata-downloads",
  category: "society",
  theme: "culture",
  description: "A public toilet on the island of Jersey.",
  color: "#48cae4",
  license: "unspecified",
  cadence: "static",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "data/toilets/toilets.csv")));
    if (rows.length < 20 || !("latitude" in rows[0]) || !("facilities" in rows[0]))
      throw new Error("toilets.csv: unexpected columns");
    return compact(
      rows.map((r) =>
        point(num(r.longitude), num(r.latitude), {
          title: r.name,
          extra: {
            parish: r.parish || null,
            run_by: r.ownerName || null,
            facilities: r.facilities ? r.facilities.toLowerCase().replace(/_/g, " ").replace(/,/g, ", ") : null,
          },
        }),
      ),
    );
  },
});
