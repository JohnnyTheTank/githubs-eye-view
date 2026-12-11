import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "global-fire-hotspots",
  name: "Strongest fire hotspots worldwide",
  repo: "shrivastava0820/firewatch-data",
  category: "nature",
  theme: "hazards",
  description:
    "One of the 3,000 most powerful heat sources a VIIRS satellite saw anywhere on Earth in the past 24 hours.",
  unit: "fire radiative power, MW",
  color: "#ff4d00",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!Array.isArray(d?.detections)) throw new Error("latest.json has no detections array");
    const strongest = [...d.detections].sort((a: any, b: any) => b.frp - a.frp).slice(0, 3000);
    return compact(
      strongest.map((f: any) => {
        const frp = num(f.frp);
        return point(f.lng, f.lat, {
          title: "Fire hotspot",
          value: frp,
          label: `${Math.round(frp ?? 0)} MW`,
          time: f.acq,
          extra: {
            satellite_pass: f.daynight === "N" ? "night" : "day",
            confidence: f.conf === "h" ? "high" : "nominal",
          },
        });
      }),
    );
  },
});
