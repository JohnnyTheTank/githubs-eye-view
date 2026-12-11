import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "norway-shadow-fleet",
  name: "Shadow-fleet tankers off Norway",
  repo: "henrfo/ArcticShadowTracker",
  category: "transport",
  theme: "ships",
  description:
    "Last satellite-checked position of each sanctioned shadow-fleet vessel seen in Norwegian and Arctic waters this week.",
  color: "#ff1f5a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<Record<string, any>>(ctx.raw(this.repo, "main", "data/verified.json"));
    const since = Date.now() - 7 * 86_400_000;
    const features = compact(
      Object.entries(d).map(([mmsi, v]) => {
        const checks: any[] = [...(v.checks ?? [])].sort((a, b) => String(a.time).localeCompare(String(b.time)));
        const c = checks.at(-1);
        if (!c?.ais || Date.parse(c.time) < since) return undefined;
        return point(c.ais.lon, c.ais.lat, {
          title: v.name || `MMSI ${mmsi}`,
          label: c.verdict === "confirmed" ? "seen on radar where reported" : "not found at reported position",
          time: c.time,
          url: `https://www.vesselfinder.com/vessels/details/${mmsi}`,
          extra: {
            mmsi,
            offset_km: typeof c.km === "number" ? c.km : null,
            satellite_checks: checks.length,
          },
        });
      }),
    );
    return features;
  },
});
