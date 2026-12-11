import { compact, defineSource, point } from "../lib/define.ts";

/** Area code → [name, lon, lat] of the main city of that utility area. */
const AREAS: [string, string, number, number][] = [
  ["01", "Hokkaido", 141.35, 43.06],
  ["02", "Tohoku", 140.87, 38.27],
  ["03", "Tokyo", 139.69, 35.69],
  ["04", "Chubu", 136.91, 35.18],
  ["05", "Hokuriku", 137.21, 36.7],
  ["06", "Kansai", 135.5, 34.69],
  ["07", "Chugoku", 132.46, 34.39],
  ["08", "Shikoku", 134.05, 34.34],
  ["09", "Kyushu", 130.4, 33.59],
  ["10", "Okinawa", 127.68, 26.21],
];

export default defineSource({
  id: "japan-power-prices",
  name: "Japanese electricity prices",
  repo: "aayusharyan/looop-price-warehouse",
  category: "society",
  theme: "economy",
  description:
    "Retail electricity price for the current half hour in a Japanese grid area on a market-linked household tariff (Looop Smart Time ONE).",
  unit: "¥/kWh",
  color: "#ffa6f0",
  license: "MIT",
  async collect(ctx) {
    const now = Date.now();
    const jstDay = new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
    const out = await Promise.all(
      AREAS.map(async ([code, name, lon, lat]) => {
        const files = (await ctx.listDir(this.repo, "main", `data/area-${code}`)).filter(
          // Tomorrow's prices are published the day before; skip them.
          (f) => f.name.endsWith(".json") && f.name.slice(0, 10) <= jstDay,
        );
        const file = files.at(-1);
        if (!file) return undefined;
        const day = file.name.slice(0, 10);
        if (now - Date.parse(day) > 14 * 86_400_000) return undefined;
        const d = await ctx.json(ctx.raw(this.repo, "main", file.path));
        const prices: { from: string; to: string; charge: number }[] = d.prices ?? [];
        if (!prices.length) return undefined;
        const slot = prices.find((p) => now >= Date.parse(p.from) && now < Date.parse(p.to));
        const mean = prices.reduce((n, p) => n + p.charge, 0) / prices.length;
        const value = Math.round((slot?.charge ?? mean) * 10) / 10;
        return point(lon, lat, {
          title: `${name} area, Japan`,
          value,
          label: `¥${value}/kWh${slot ? " now" : ` average on ${day}`}`,
          time: new Date(slot?.from ?? `${day}T12:00:00+09:00`).toISOString(),
          url: "https://looop-denki.com/",
          extra: {
            day,
            day_mean: Math.round(mean * 10) / 10,
            day_min: Math.min(...prices.map((p) => p.charge)),
            day_max: Math.max(...prices.map((p) => p.charge)),
          },
        });
      }),
    );
    if (!compact(out).length) throw new Error("no recent price files");
    return compact(out);
  },
});
