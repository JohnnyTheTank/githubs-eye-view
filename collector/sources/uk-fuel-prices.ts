import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, type GeoFeature, num, point } from "../lib/define.ts";

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export default defineSource({
  id: "uk-fuel-prices",
  name: "UK fuel prices by town",
  repo: "fuelpricetoday/uk-fuel-prices-history",
  category: "society",
  theme: "economy",
  description: "Average unleaded petrol price across the filling stations of each UK town on the latest day.",
  unit: "pence/litre",
  color: "#ff5c8a",
  license: "unspecified",
  async collect(ctx) {
    const [townsText, stationsText] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/towns-daily.csv")),
      ctx.text(ctx.raw(this.repo, "main", "data/stations.csv")),
    ]);
    // Town position = median of its stations' coordinates (stations.csv has lat/lon per station).
    const coords = new Map<string, { lon: number[]; lat: number[] }>();
    for (const s of parseCsv(stationsText)) {
      const lat = num(s.latitude);
      const lon = num(s.longitude);
      if (lat === undefined || lon === undefined || !s.town) continue;
      const key = `${slug(s.town)}|${s.nation}`;
      const c = coords.get(key) ?? { lon: [], lat: [] };
      c.lon.push(lon);
      c.lat.push(lat);
      coords.set(key, c);
    }
    const towns = parseCsv(townsText);
    if (!towns.length || !("unleaded_avg_ppl" in towns[0])) throw new Error("unexpected towns-daily.csv");
    const last =
      towns
        .map((r) => r.date)
        .sort()
        .at(-1) ?? "";
    const out: (GeoFeature | undefined)[] = [];
    for (const t of towns) {
      if (t.date !== last) continue;
      const c = coords.get(`${t.town_slug}|${t.nation}`);
      if (!c) continue;
      const petrol = num(t.unleaded_avg_ppl);
      out.push(
        point(median(c.lon), median(c.lat), {
          title: t.town,
          value: petrol,
          label: petrol !== undefined ? `${petrol}p unleaded` : undefined,
          time: `${last}T12:00:00Z`,
          extra: {
            unleaded_min_ppl: num(t.unleaded_min_ppl) ?? null,
            diesel_avg_ppl: num(t.diesel_avg_ppl) ?? null,
            diesel_min_ppl: num(t.diesel_min_ppl) ?? null,
            stations: num(t.unleaded_stations) ?? null,
            nation: t.nation,
          },
        }),
      );
    }
    return compact(out);
  },
});
