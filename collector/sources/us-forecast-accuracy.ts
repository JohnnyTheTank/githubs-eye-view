import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 30;

export default defineSource({
  id: "us-forecast-accuracy",
  name: "Air quality and pollen forecast accuracy (US)",
  repo: "basicbill/Air-Quality-and-Pollen-Tracker",
  category: "nature",
  theme: "environment",
  description:
    "A US city (by its airport code) with the share of air-quality and pollen forecasts that came true over the past 30 days.",
  unit: "% of forecasts accurate",
  color: "#7ee8fa",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/results.json"));
    if (!Array.isArray(d)) throw new Error("results.json is not an array");
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    const by = new Map<string, any[]>();
    for (const r of d) {
      if (String(r.date) < cutoff) continue;
      const list = by.get(r.location) ?? [];
      list.push(r);
      by.set(r.location, list);
    }
    return compact(
      [...by].map(([icao, rows]) => {
        const ap = ctx.gaz.airport(icao);
        if (!ap) return undefined;
        const acc = (type: string) => {
          const xs = rows.filter((r) => r.type === type);
          return xs.length ? Math.round((100 * xs.filter((r) => r.accurate).length) / xs.length) : null;
        };
        const latestDate: string =
          rows
            .map((r) => r.date)
            .sort()
            .at(-1) ?? "";
        // Same-day actuals (lead time 1 day).
        const aq = rows.find((r) => r.date === latestDate && r.type === "air_quality" && r.lead_days === 1);
        const pol = rows.find((r) => r.date === latestDate && r.type === "pollen" && r.lead_days === 1);
        const all = Math.round((100 * rows.filter((r) => r.accurate).length) / rows.length);
        return point(ap.lon, ap.lat, {
          title: `${ap.city || ap.name} (${icao})`,
          value: all,
          label: `${all}% accurate`,
          time: latestDate,
          extra: {
            aqi_accuracy_pct: acc("air_quality"),
            pollen_accuracy_pct: acc("pollen"),
            latest_aqi: aq?.actual_aqi ?? null,
            latest_pollen_level: pol?.actual_level ?? null,
            forecasts_checked: rows.length,
          },
        });
      }),
    );
  },
});
