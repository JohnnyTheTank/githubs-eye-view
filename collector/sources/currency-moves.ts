import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const CURRENCIES: Record<string, string> = {
  Australia: "Australian dollar",
  Brazil: "Brazilian real",
  Canada: "Canadian dollar",
  China: "Chinese yuan",
  Denmark: "Danish krone",
  Euro: "Euro",
  "Hong Kong": "Hong Kong dollar",
  India: "Indian rupee",
  Japan: "Japanese yen",
  Malaysia: "Malaysian ringgit",
  Mexico: "Mexican peso",
  "New Zealand": "New Zealand dollar",
  Norway: "Norwegian krone",
  Singapore: "Singapore dollar",
  "South Africa": "South African rand",
  "South Korea": "South Korean won",
  "Sri Lanka": "Sri Lankan rupee",
  Sweden: "Swedish krona",
  Switzerland: "Swiss franc",
  Taiwan: "Taiwan dollar",
  Thailand: "Thai baht",
  "United Kingdom": "Pound sterling",
  Venezuela: "Venezuelan bolívar",
};

export default defineSource({
  id: "currency-moves",
  name: "Currency moves against the dollar",
  repo: "datasets/exchange-rates",
  category: "society",
  theme: "economy",
  description:
    "How much a currency gained or lost against the US dollar over the past 30 days (Federal Reserve reference rates).",
  unit: "% over 30 days",
  color: "#c6ff4d",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/daily.csv"));
    // The file is grouped by country, so only a full parse reaches every series.
    const rows = parseCsv(tailCsv(text, 400_000));
    if (!rows.length || !("Exchange rate" in rows[0])) throw new Error("unexpected daily.csv");
    const series = new Map<string, [string, number][]>();
    for (const r of rows) {
      const v = num(r["Exchange rate"]);
      if (v === undefined || v <= 0) continue;
      let s = series.get(r.Country);
      if (!s) {
        s = [];
        series.set(r.Country, s);
      }
      s.push([r.Date, v]);
    }
    const out = [...series].map(([name, s]) => {
      s.sort((a, b) => a[0].localeCompare(b[0]));
      const last = s.at(-1);
      if (!last || Date.now() - Date.parse(last[0]) > 21 * 86_400_000) return undefined;
      const from = new Date(Date.parse(last[0]) - 30 * 86_400_000).toISOString().slice(0, 10);
      const base = s.filter(([d]) => d <= from).at(-1);
      if (!base) return undefined;
      // Rates are local units per dollar: a falling rate means a stronger currency.
      const change = Math.round((base[1] / last[1] - 1) * 10_000) / 100;
      const place =
        name === "Euro"
          ? { lon: 8.68, lat: 50.11 } // European Central Bank, Frankfurt
          : ctx.gaz.country(name);
      if (!place) return undefined;
      return point(place.lon, place.lat, {
        title: CURRENCIES[name] ?? `Currency of ${name}`,
        value: change,
        label: `${change > 0 ? "+" : ""}${change}% vs USD`,
        time: `${last[0]}T12:00:00Z`,
        url: "https://www.federalreserve.gov/releases/h10/current/",
        extra: { per_usd: last[1], per_usd_30_days_ago: base[1] },
      });
    });
    return compact(out);
  },
});
