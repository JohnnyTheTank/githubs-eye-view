import { compact, defineSource, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 7;

type Report = {
  id: string;
  origin: string;
  place: string;
  magnitude: string | null;
  lat: number | null;
  lon: number | null;
  depth: number | null;
  max_int: string | null;
};

export default defineSource({
  id: "japan-earthquakes",
  name: "Earthquakes (Japan, JMA)",
  repo: "bubbleman3333/bosai_site",
  category: "nature",
  theme: "hazards",
  description: "An earthquake felt in Japan during the past week, from the Japan Meteorological Agency's reports.",
  unit: "magnitude",
  color: "#ff6b3d",
  license: "unspecified",
  async collect(ctx) {
    // One file per report, named by its Japanese wall-clock time: YYYYMMDDHHMMSS.json
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000 + 9 * 3_600_000)
      .toISOString()
      .replace(/\D/g, "")
      .slice(0, 14);
    const files = (await ctx.listDir(this.repo, "main", "data/quakes")).filter((f) => f.name >= cutoff);
    const reports = await Promise.all(files.map((f) => ctx.json<Report>(ctx.raw(this.repo, "main", f.path))));
    // Later reports about one quake replace earlier ones.
    const quakes = new Map(reports.map((r) => [`${r.origin} ${r.place}`, r]));
    return compact(
      [...quakes].map(([key, q]) => {
        const mag = num(q.magnitude);
        const known = mag !== undefined && mag >= 0 ? mag : undefined;
        return point(q.lon, q.lat, {
          title: q.place,
          value: known,
          label: known !== undefined ? `M${known}` : undefined,
          time: q.origin,
          key,
          extra: { depth_km: num(q.depth) ?? null, max_intensity: q.max_int },
        });
      }),
    );
  },
});
