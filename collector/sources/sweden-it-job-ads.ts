import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "sweden-it-job-ads",
  name: "IT job ads in Sweden",
  repo: "Daggerabuse/sweden-jobs",
  category: "society",
  theme: "economy",
  description: "IT job ads currently on Sweden's public employment service, for the ten municipalities with the most.",
  unit: "open ads",
  color: "#00d9a0",
  license: "MIT",
  async collect(ctx) {
    const [meta, csv] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "master", "results/meta.json")),
      ctx.text(ctx.raw(this.repo, "master", "results/top_cities.csv")),
    ]);
    if (!(Date.now() - Date.parse(meta.data_date) < 14 * 86_400_000)) throw new Error(`stale: ${meta.data_date}`);
    const rows = parseCsv(csv);
    if (!rows.length || !("municipality" in rows[0])) throw new Error("unexpected top_cities.csv");
    return compact(
      rows.map((r) => {
        const at = ctx.gaz.city(r.municipality, "SE");
        const ads = num(r.ads);
        if (!at || ads === undefined) return undefined;
        return point(at.lon, at.lat, {
          title: r.municipality,
          value: ads,
          label: `${ads} ads`,
          time: `${meta.data_date}T12:00:00Z`,
          url: `https://github.com/${this.repo}`,
          extra: { share_of_all_percent: num(r.percent) ?? null, ads_in_country: meta.ads },
        });
      }),
    );
  },
});
