import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "spain-earthquakes",
  name: "Earthquakes (Spain, IGN)",
  repo: "rodrigo-j-goncalves/terremotos-dashboard",
  category: "nature",
  theme: "hazards",
  description:
    "An earthquake in or near Spain in the past week, from the catalogue of the Instituto Geográfico Nacional.",
  unit: "magnitude",
  color: "#ff6f61",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "terremotos_db.csv")), ",");
    if (!rows.length || !("timestamp_utc" in rows[0]!)) throw new Error("unexpected earthquake CSV");
    const cutoff = Date.now() - 7 * 86_400_000;
    return compact(
      rows.map((r) => {
        const time = new Date(`${r.timestamp_utc}Z`);
        if (!(time.getTime() >= cutoff)) return undefined;
        const mag = num(r.magnitud);
        return point(r.longitud, r.latitud, {
          title: r.localizacion || "Earthquake",
          value: mag,
          label: mag !== undefined ? `M${mag}` : undefined,
          time: time.toISOString(),
          extra: { depth_km: num(r.profundidad_km) ?? null, felt_intensity: r.int_max || null },
        });
      }),
    );
  },
});
