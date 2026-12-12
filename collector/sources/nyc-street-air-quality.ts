import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "nyc-street-air-quality",
  name: "Street-level PM2.5 (New York City)",
  repo: "nychealth/nyccas-data",
  category: "nature",
  theme: "environment",
  description: "Fine particle pollution in the latest hour at a street-side monitor of the NYC health department.",
  unit: "µg/m³ PM2.5",
  color: "#a7f3d0",
  license:
    "Citation required: New York City Department of Health and Mental Hygiene and Queens College, New York City Community Air Survey, Real-time PM2.5 Monitor Data; repository GPL-3.0",
  async collect(ctx) {
    // One CSV per month; early on the 1st the current month does not exist yet.
    const file = async (d: Date) =>
      parseCsv(
        await ctx.text(ctx.raw(this.repo, "main", `hist/csv/${d.getUTCFullYear()}/${d.getUTCMonth() + 1}.csv`)),
        ",",
      );
    const now = new Date();
    const rows = await file(now).catch(() => file(new Date(now.getUTCFullYear(), now.getUTCMonth() - 1, 15)));
    if (!rows.length || !("SiteID" in rows[0]) || !("Value" in rows[0])) throw new Error("unexpected columns");
    const latest = new Map<string, { time: number; value: number }>();
    for (const r of rows) {
      const time = Date.parse(`${r.ObservationTimeUTC.replace(" ", "T")}Z`);
      const value = num(r.Value);
      if (value === undefined || !Number.isFinite(time)) continue;
      if (time >= (latest.get(r.SiteID)?.time ?? 0)) latest.set(r.SiteID, { time, value });
    }
    const sites = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "hist/csv/location.csv")), ",");
    // A monitor that moved has several rows; the last one is the current spot.
    const current = new Map(sites.map((s) => [s.SiteID, s]));
    return compact(
      [...latest].map(([id, m]) => {
        const s = current.get(id);
        if (!s || m.time < Date.now() - 3 * 86_400_000) return undefined;
        return point(s.Longitude, s.Latitude, {
          title: s.Location,
          value: m.value,
          label: `${m.value} µg/m³`,
          time: new Date(m.time).toISOString(),
          url: "https://a816-dohbesp.nyc.gov/IndicatorPublic/data-features/realtime-air-quality/",
        });
      }),
    );
  },
});
