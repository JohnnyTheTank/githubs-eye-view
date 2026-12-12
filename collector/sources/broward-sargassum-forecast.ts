import { compact, defineSource, point } from "../lib/define.ts";

interface Site {
  name: string;
  lat: number;
  lon: number;
  leads?: { lead_days: number; target_date: string; probability: number }[];
}

export default defineSource({
  id: "broward-sargassum-forecast",
  name: "Sargassum seaweed forecast (Florida)",
  repo: "nareshrajesh787/sargassum-forecast",
  category: "nature",
  theme: "environment",
  description: "Tomorrow's chance that sargassum seaweed piles up on a beach in Broward County, Florida.",
  unit: "%",
  color: "#b5a642",
  license:
    "Data under its sources' terms: FIU Sargassum Watch, NOAA AOML / USF Optical Oceanography Lab, E.U. Copernicus Marine Service Information, Open-Meteo.com; code MIT",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "outputs/forecasts")).filter((f) =>
      /^\d{4}-\d{2}-\d{2}\.json$/.test(f.name),
    );
    const last = files.at(-1);
    if (!last) throw new Error("no forecast files");
    const d = await ctx.json<{ issue_date: string; sites?: Site[] }>(ctx.raw(this.repo, "main", last.path));
    if (!Array.isArray(d.sites)) throw new Error(`${last.name}: no sites`);
    return compact(
      d.sites.map((s) => {
        const next = s.leads?.[0];
        if (!next) return undefined;
        const pct = Math.round(next.probability * 1000) / 10;
        return point(s.lon, s.lat, {
          title: s.name,
          value: pct,
          label: `${pct}%`,
          time: `${d.issue_date}T12:00:00Z`,
          url: "https://github.com/nareshrajesh787/sargassum-forecast",
          extra: { issued: d.issue_date, forecast_for: next.target_date },
        });
      }),
    );
  },
});
