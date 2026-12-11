import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-state-gas-prices",
  name: "US petrol prices by state",
  repo: "xynurse/thegasmap-data",
  category: "society",
  theme: "economy",
  description: "Average price of a gallon of regular petrol in a US state, from the latest published AAA average.",
  unit: "USD/gallon",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "Prices/MasterGas.csv"));
    // The newest rows are often estimates calibrated from another feed; keep only real AAA figures.
    const rows = parseCsv(text).filter((r) => r.Source === "AAA");
    const day = rows
      .map((r) => r.Date)
      .sort()
      .at(-1);
    if (!day || !(Date.now() - Date.parse(day) < 14 * 86_400_000)) throw new Error(`stale: last AAA day ${day}`);
    const dollars = (v: string | undefined) => num(v?.replace("$", ""));
    return compact(
      rows
        .filter((r) => r.Date === day)
        .map((r) => {
          const st = ctx.gaz.usState(r.State);
          const regular = dollars(r.Regular);
          if (!st || regular === undefined) return undefined;
          const usd = Math.round(regular * 100) / 100;
          return point(st.lon, st.lat, {
            title: `Petrol · ${st.name}`,
            value: usd,
            label: `$${usd.toFixed(2)}/gal`,
            time: `${day}T12:00:00Z`,
            url: "https://gasprices.aaa.com/",
            extra: { mid_grade: dollars(r["Mid-Grade"]) ?? null, premium: dollars(r.Premium) ?? null },
          });
        }),
    );
  },
});
