import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "nyc-cannabis-shops",
  name: "Legal cannabis shops (New York City)",
  repo: "vitalcity-nyc/nyc-vice-map",
  category: "society",
  theme: "culture",
  description: "A licensed adult-use cannabis dispensary that is open in New York City.",
  color: "#7ddf64",
  license: "unspecified",
  async collect(ctx) {
    const file = (name: string) => ctx.raw(this.repo, "main", `docs/data/${name}`);
    const rows = parseCsv(await ctx.text(file("locations.csv")), ",");
    if (!rows[0] || !("operational_status" in rows[0])) throw new Error("locations.csv: unexpected columns");
    const { generated_at } = await ctx.json(file("methodology.json"));
    return compact(
      rows
        .filter((r) => r.category === "cannabis" && r.operational_status === "Active")
        .map((r) =>
          point(r.lon, r.lat, {
            title: r.name,
            time: generated_at,
            url: r.source_url || undefined,
            extra: { borough: r.borough, address: r.address, opened: r.opened || null },
          }),
        ),
    );
  },
});
