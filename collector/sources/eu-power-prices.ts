import { defineSource, type GeoFeature, num } from "../lib/define.ts";

/** Bidding zone → [lon, lat] of the zone's geographic centre (approximate, from country centroids). */
const ZONE_CENTRE: Record<string, [number, number]> = {
  AT: [14.55, 47.52],
  BE: [4.47, 50.5],
  DE_LU: [10.45, 51.17],
  DK1: [9.2, 56.2], // Jutland and Funen (West Denmark)
  ES: [-3.7, 40.2],
  FR: [2.21, 46.6],
  IT_NORD: [9.9, 45.5], // Northern Italy bidding zone, around Lombardy
  NL: [5.29, 52.13],
  PL: [19.15, 51.92],
};

export default defineSource({
  id: "eu-power-prices",
  name: "European day-ahead power price forecast",
  repo: "Karel-deVries/power-forecast-live",
  category: "infrastructure",
  theme: "energy",
  description:
    "Forecast day-ahead wholesale electricity price for the current hour in a European bidding zone (falls back to the day's average once the forecast day has passed).",
  unit: "€/MWh",
  color: "#f9f871",
  license: "unspecified",
  async collect(ctx) {
    const z = await ctx.json(ctx.raw(this.repo, "main", "data/zones.json"));
    if (!Array.isArray(z.zones)) throw new Error("zones.json: no zones");
    const now = Date.now();
    const out: GeoFeature[] = [];
    for (const zone of z.zones) {
      const c = ZONE_CENTRE[zone.code];
      if (!c) continue;
      const d = await ctx.json(ctx.raw(this.repo, "main", `data/${zone.code}.json`));
      const latest = d.latest ?? {};
      const ts: string[] = latest.ts_utc ?? [];
      const prices: number[] = latest.headline ?? [];
      // Hour slot that contains "now"; ts_utc are hour starts like "2026-12-09T23:00Z".
      const idx = ts.findIndex((t, i) => {
        const start = Date.parse(t);
        const end = i + 1 < ts.length ? Date.parse(ts[i + 1]) : start + 3_600_000;
        return now >= start && now < end;
      });
      const mean =
        num(zone.summary?.mean) ?? (prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined);
      const value = idx >= 0 ? num(prices[idx]) : mean;
      if (value === undefined) continue;
      const min = prices.length ? Math.min(...prices) : undefined;
      const max = prices.length ? Math.max(...prices) : undefined;
      out.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: c },
        properties: {
          title: `${zone.name} (${zone.code})`,
          value: Math.round(value * 10) / 10,
          label: `${value.toFixed(0)} €/MWh${idx >= 0 ? " now" : ` avg ${latest.date ?? ""}`}`,
          time: idx >= 0 ? new Date(Date.parse(ts[idx])).toISOString() : latest.issued_at,
          extra: {
            forecast_day: latest.date ?? zone.summary?.date ?? null,
            day_mean: mean !== undefined ? Math.round(mean * 10) / 10 : null,
            day_min: min ?? null,
            day_max: max ?? null,
            model: latest.headline_model ?? null,
            issued_at: latest.issued_at ?? null,
          },
        },
      });
    }
    return out;
  },
});
