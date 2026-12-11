import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 365;

export default defineSource({
  id: "ann-arbor-invasive-plants",
  name: "Invasive plants (Ann Arbor)",
  repo: "stilesel/InvasiveWatch",
  category: "nature",
  theme: "wildlife",
  description: "An invasive plant observed in Ann Arbor, Michigan, during the past year.",
  color: "#c6ff00",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "docs/data/observations.csv")), ",");
    if (!rows[0]?.observed_on || !rows[0]?.common_name) throw new Error("observations.csv: unexpected columns");
    const latest =
      rows
        .map((r) => r.observed_on)
        .sort()
        .at(-1) ?? "";
    const from = new Date(Date.parse(latest) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows
        .filter((r) => r.observed_on >= from)
        .map((r) =>
          point(Math.round(Number(r.longitude) * 1000) / 1000, Math.round(Number(r.latitude) * 1000) / 1000, {
            title: r.common_name,
            time: `${r.observed_on}T12:00:00Z`,
            url: `https://www.inaturalist.org/observations/${r.id}`,
            extra: { scientific_name: r.species, city: r.city, state: r.state },
          }),
        ),
    );
  },
});
