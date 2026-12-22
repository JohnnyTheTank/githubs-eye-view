import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "ukraine-refugees-europe",
  name: "Ukrainian refugees in Europe",
  repo: "datasets/ukraine-temporary-protection",
  category: "society",
  theme: "security",
  description:
    "How many people from Ukraine live under temporary protection in a European country, at the end of the latest month reported.",
  unit: "people",
  color: "#ffe14d",
  license: "CC BY 4.0, source: Eurostat (migr_asytpsm, demo_pjan); repo unspecified",
  cadence: "monthly",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/latest.csv")));
    if (!rows[0] || !("ukrainians" in rows[0])) throw new Error("latest.csv: unexpected columns");
    return compact(
      rows.map((r) => {
        // Totals such as EU27_2020; Eurostat writes EL for Greece.
        if (r.geo.length !== 2) return undefined;
        const c = ctx.gaz.country(r.geo === "EL" ? "GR" : r.geo);
        const people = num(r.ukrainians);
        if (!c || people === undefined) return undefined;
        return point(c.lon, c.lat, {
          title: r.country,
          value: people,
          label: `${people.toLocaleString("en-US")} people`,
          time: r.month,
          key: r.geo,
          extra: { per_1000_residents: num(r.ukrainians_per_1000) ?? null, month: r.month },
        });
      }),
    );
  },
});
