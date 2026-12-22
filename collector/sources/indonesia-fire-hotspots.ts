import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "indonesia-fire-hotspots",
  name: "Fire hotspots in Indonesia",
  repo: "roslynup/indonesia-fire-monitor",
  category: "nature",
  theme: "hazards",
  description: "A heat source in Indonesia seen by NASA's VIIRS satellite sensors in recent days.",
  unit: "fire radiative power (MW)",
  color: "#ff3b1f",
  license: "NASA FIRMS (VIIRS active fire, free use with acknowledgement); repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "docs/hotspots_latest.csv")));
    if (rows.length && !("detected_at" in rows[0])) throw new Error("hotspots_latest.csv: unexpected columns");
    return compact(
      rows.map((r) => {
        const frp = num(r.frp);
        return point(r.longitude, r.latitude, {
          title: r.regency ? `Fire hotspot in ${r.regency}` : "Fire hotspot",
          value: frp,
          label: frp === undefined ? undefined : `${frp} MW`,
          time: r.detected_at.replace(" ", "T"),
          extra: { province: r.province || null, satellite: r.source || null, confidence: r.confidence_label || null },
        });
      }),
    );
  },
});
