import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

// Egg-producing districts and renamed cities the gazetteer does not know by these names.
const PLACES: Record<string, [number, number]> = {
  "East Godavari": [81.78, 17.0],
  "West Godavari": [81.52, 16.54],
  Hospet: [76.39, 15.27],
  Barwala: [75.91, 29.37],
  Namakkal: [78.17, 11.22],
  "Brahmapur (Berhampur)": [84.79, 19.31],
};

export default defineSource({
  id: "india-egg-prices",
  name: "Egg prices in India",
  repo: "manthriashishraj-dev/india-mandi-egg-prices",
  category: "society",
  theme: "economy",
  description: "Average price of one egg this month in a market tracked by India's egg board (NECC).",
  unit: "₹ per egg",
  color: "#ffd27f",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/egg-markets-monthly.csv"));
    const built = /^# Built (\d{4}-\d{2}-\d{2})/m.exec(text)?.[1];
    if (!built || !(Date.now() - Date.parse(built) < 21 * 86_400_000)) throw new Error(`stale: built ${built}`);
    const rows = parseCsv(
      text
        .split("\n")
        .filter((l) => !l.startsWith("#"))
        .join("\n"),
      ",",
    );
    if (!rows.length || !("average_rate_per_egg_inr" in rows[0])) throw new Error("unexpected egg-markets-monthly.csv");
    const month =
      rows
        .map((r) => r.month)
        .sort()
        .at(-1) ?? "";
    const before = new Map<string, number>();
    const yearAgo = `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;
    for (const r of rows) {
      const v = num(r.average_rate_per_egg_inr);
      if (r.month === yearAgo && v !== undefined) before.set(r.market, v);
    }
    return compact(
      rows
        .filter((r) => r.month === month)
        .map((r) => {
          const known = PLACES[r.market];
          const city = known ? undefined : ctx.gaz.city(r.market.replace(/\s*\(.*\)/, ""), "IN");
          const at = known ?? (city ? [city.lon, city.lat] : undefined);
          const v = num(r.average_rate_per_egg_inr);
          if (!at || v === undefined) return undefined;
          return point(at[0], at[1], {
            title: r.market,
            value: v,
            label: `₹${v.toFixed(2)}`,
            time: `${built}T12:00:00Z`,
            url: "https://todaymarketrates.com/egg-rate/",
            extra: {
              state: r.state,
              month,
              kind: r.section,
              same_month_last_year: before.get(r.market) ?? null,
              note: "NECC suggested prices are merely suggestive and not mandatory.",
              source: "NECC, via Today Market Rates",
            },
          });
        }),
    );
  },
});
