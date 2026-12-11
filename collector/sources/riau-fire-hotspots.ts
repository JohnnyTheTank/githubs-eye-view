import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "riau-fire-hotspots",
  name: "Fire hotspots in Riau (Sumatra)",
  repo: "roslynup/riau-hotspot-monitor",
  category: "nature",
  theme: "hazards",
  description: "A heat source in the Riau area of Indonesia seen by NASA's VIIRS satellite sensors in recent days.",
  unit: "MW fire radiative power",
  color: "#ff2d55",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "docs/hotspots_latest.csv")));
    if (rows.length && !("detected_at" in rows[0])) throw new Error("unexpected CSV header");
    return compact(
      rows.map((r) => {
        const frp = num(r.frp);
        return point(r.longitude, r.latitude, {
          title: "Fire hotspot",
          value: frp,
          label: frp === undefined ? undefined : `${frp} MW`,
          time: r.detected_at.replace(" ", "T"),
          extra: { satellite: r.source, confidence: r.confidence_label || null, day_or_night: r.daynight || null },
        });
      }),
    );
  },
});
