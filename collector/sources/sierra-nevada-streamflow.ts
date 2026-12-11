import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "sierra-nevada-streamflow",
  name: "River flow in the Sierra Nevada",
  repo: "bdgroves/sierra-flow-cobol",
  category: "nature",
  theme: "weather",
  description:
    "A USGS river gauge in California's Sierra Nevada with its flow compared with what is normal for the date.",
  unit: "ft³/s",
  color: "#2dd4bf",
  license: "unspecified",
  async collect(ctx) {
    const [results, sites] = await Promise.all(
      ["results.csv", "sites.csv"].map(async (f) => parseCsv(await ctx.text(ctx.raw(this.repo, "main", f)), ",")),
    );
    const bySite = new Map(sites.map((s) => [s.site_id, s]));
    const cutoff = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      results.map((r) => {
        const s = bySite.get(r.site_id);
        const flow = num(r.last_cfs);
        if (!s || flow === undefined || r.last_date < cutoff) return undefined;
        return point(s.lon, s.lat, {
          title: s.short_name,
          value: flow,
          label: `${flow} ft³/s`,
          time: `${r.last_date}T12:00:00-08:00`,
          key: r.site_id,
          extra: { compared_with_normal: r.class?.toLowerCase() ?? null, percent_of_median: num(r.pct_median) ?? null },
        });
      }),
    );
  },
});
