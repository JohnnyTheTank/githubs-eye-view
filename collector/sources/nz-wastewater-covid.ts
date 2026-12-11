import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "nz-wastewater-covid",
  name: "New Zealand COVID in wastewater",
  repo: "ESR-NZ/covid_in_wastewater",
  category: "society",
  theme: "health",
  description: "Latest weekly SARS-CoV-2 level at each New Zealand wastewater sampling site.",
  unit: "million genome copies per person per day",
  color: "#2ec4b6",
  license: "unspecified",
  async collect(ctx) {
    const [sites, weekly] = await Promise.all(
      ["data/sites.csv", "data/ww_site.csv"].map((f) => ctx.text(ctx.raw(this.repo, "main", f))),
    );
    const rows = parseCsv(weekly, ",").filter((r) => num(r.copies_per_day_per_person) !== undefined);
    const newest =
      rows
        .map((r) => r.week_end_date)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("ww_site.csv: no rows");
    const floor = new Date(Date.parse(newest) - 21 * 86_400_000).toISOString().slice(0, 10);
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (r.week_end_date < floor) continue;
      const old = latest.get(r.SampleLocation);
      if (!old || old.week_end_date < r.week_end_date) latest.set(r.SampleLocation, r);
    }
    return compact(
      parseCsv(sites, ",").map((s) => {
        const r = latest.get(s.SampleLocation);
        if (!r) return undefined;
        const value = Math.round((num(r.copies_per_day_per_person) as number) / 1e4) / 100;
        return point(s.Longitude, s.Latitude, {
          title: s.DisplayName,
          value,
          label: `${value}M copies`,
          time: r.week_end_date,
          extra: { region: s.Region, population: num(s.Population) ?? null },
        });
      }),
    );
  },
});
