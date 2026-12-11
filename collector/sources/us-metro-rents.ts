import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-metro-rents",
  name: "Rents in US metro areas",
  repo: "abcotvdata/price_tracker",
  category: "society",
  theme: "economy",
  description: "Typical monthly rent and home value in one of the 100 largest US metro areas (Zillow indexes).",
  unit: "USD rent per month",
  color: "#b197fc",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "housing/housing_data.csv")), ",");
    const newest =
      rows
        .map((r) => r.date)
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(newest) < 90 * 86_400_000)) throw new Error(`stale: newest ${newest}`);
    const latest = rows.filter((r) => r.date === newest);
    const homes = new Map(latest.filter((r) => r.category === "Home Sales").map((r) => [r.geoid, num(r.value)]));
    return compact(
      latest
        .filter((r) => r.category === "Rental Prices" && r.state_abbreviation !== "US")
        .map((r) => {
          const rent = num(r.value);
          // "Dallas-Fort Worth-Arlington" → Dallas; the full name first for places like Winston-Salem.
          const parts = r.location.split(/[-/]/);
          const city = [r.location, parts.slice(0, 2).join("-"), parts[0]]
            .map((name) => ctx.gaz.city(name, "US", r.state_abbreviation))
            .find((c) => c?.admin1 === r.state_abbreviation);
          if (!city || rent === undefined) return undefined;
          const home = homes.get(r.geoid);
          return point(city.lon, city.lat, {
            title: `${r.location}, ${r.state_abbreviation}`,
            value: Math.round(rent),
            label: `$${Math.round(rent)}/month`,
            time: `${newest}T00:00:00Z`,
            url: "https://www.zillow.com/research/data/",
            extra: { typical_home_value_usd: home ? Math.round(home) : null },
          });
        }),
    );
  },
});
