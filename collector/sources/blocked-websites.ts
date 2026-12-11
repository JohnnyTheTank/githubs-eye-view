import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "blocked-websites",
  name: "Blocked websites by country",
  repo: "Yuix-Networks/blocked-sites-dataset",
  category: "society",
  theme: "internet",
  description:
    "Number of domains OONI confirmed as blocked in a country during the latest full month (untested domains are not counted).",
  unit: "blocked domains",
  color: "#ff4d8d",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/summary.csv")));
    if (!rows.length || !("domains_with_confirmed_blocking" in rows[0])) throw new Error("unexpected summary.csv");
    const month =
      rows
        .map((r) => r.month)
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(`${month}-01`) < 75 * 86_400_000)) throw new Error(`stale: latest month ${month}`);
    return compact(
      rows.map((r) => {
        if (r.month !== month) return undefined;
        const n = num(r.domains_with_confirmed_blocking);
        const c = ctx.gaz.country(r.country_code);
        if (!n || !c) return undefined;
        return point(c.lon, c.lat, {
          title: `Blocked websites · ${r.country_name}`,
          value: n,
          label: `${n} domains blocked`,
          time: `${month}-01T00:00:00Z`,
          url: "https://explorer.ooni.org/",
          extra: {
            month,
            domains_tested: num(r.domains_listed) ?? null,
            measurements: num(r.measurements) ?? null,
            confirmed_measurements: num(r.confirmed) ?? null,
          },
        });
      }),
    );
  },
});
