import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, validLonLat } from "../lib/define.ts";

export default defineSource({
  id: "ho-chi-minh-traffic",
  name: "Ho Chi Minh City traffic speed",
  repo: "koishihartmann/HCMC-Traffic-Flow-Data",
  category: "transport",
  theme: "transit",
  description: "Current driving speed on a representative stretch of each of Ho Chi Minh City's main roads.",
  unit: "km/h",
  style: "line",
  color: "#ffea00",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/traffic_congestion.csv")), ",");
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (r.status === "ok") latest.set(r.location_id, r);
    }
    const out: GeoFeature[] = [];
    for (const r of latest.values()) {
      const a = validLonLat(r.segment_start_longitude, r.segment_start_latitude);
      const b = validLonLat(r.segment_end_longitude, r.segment_end_latitude);
      const speed = num(r.current_speed_kmph);
      if (!a || !b || speed === undefined) continue;
      // Only the two ends of the measured segment are published, so it is drawn straight.
      out.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: [a, b] },
        properties: {
          title: r.street_name,
          value: speed,
          label: `${speed} km/h (${String(r.congestion_level).replace(/_/g, " ")})`,
          time: r.retrieved_at_utc,
          extra: { free_flow_kmh: num(r.free_flow_speed_kmph) ?? null, delay_seconds: num(r.delay_seconds) ?? null },
        },
      });
    }
    return out;
  },
});
