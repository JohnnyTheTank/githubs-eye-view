import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "northeast-power-outages",
  name: "Power cuts in the US Northeast by county",
  repo: "wxdenyss/NortheastPowerOutages",
  category: "infrastructure",
  theme: "energy",
  description: "A county in the north-eastern US with customers without power, added up from the utilities' maps.",
  unit: "customers affected",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/latest.csv"));
    if (!text.startsWith("timestamp_utc,")) throw new Error("unexpected latest.csv header");
    const cutoff = Date.now() - 86_400_000;
    return compact(
      parseCsv(text, ",").map((r) => {
        const out = num(r.customers_out);
        if (!out || !(Date.parse(r.timestamp_utc) >= cutoff)) return undefined;
        const county = ctx.gaz.usCounty(r.fips);
        if (!county) return undefined;
        return point(county.lon, county.lat, {
          title: `${county.name}, ${r.state}`,
          value: out,
          label: `${out} customer${out === 1 ? "" : "s"}`,
          time: r.timestamp_utc,
          key: r.fips,
          extra: { percent_of_customers: num(r.pct_out) ?? null, utilities: r.utilities },
        });
      }),
    );
  },
});
