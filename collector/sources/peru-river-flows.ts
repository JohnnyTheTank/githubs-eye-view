import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "peru-river-flows",
  name: "River flows in northern Peru",
  repo: "LuisEduardoValverdeRamos/observatorio-rio-piura",
  category: "nature",
  theme: "weather",
  description:
    "Latest flow at river gauges of the Piura, Chira and Tumbes basins, with the weather service's alert level.",
  unit: "m³/s",
  color: "#38e8ff",
  license:
    "CC BY 4.0, credit: Observatorio Río Piura, con datos de SENAMHI y del PECHP; primary data under each institution's terms; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!Array.isArray(d.stations)) throw new Error("latest.json has no stations");
    if (!(Date.now() - Date.parse(d.generated_at_utc) < 4 * 86_400_000))
      throw new Error(`latest.json is stale (${d.generated_at_utc})`);
    // Status names come from the national weather service (SENAMHI): normal, amarillo, naranja, rojo.
    const alert: Record<string, string> = {
      normal: "normal",
      amarillo: "yellow alert",
      naranja: "orange alert",
      rojo: "red alert",
    };
    return compact(
      d.stations
        .filter((s: any) => s.unit === "m3/s" && typeof s.value === "number" && s.quality === "ok")
        .map((s: any) =>
          point(s.lon, s.lat, {
            title: `${s.name} · ${s.river}`,
            value: Math.round(s.value * 10) / 10,
            label: `${Math.round(s.value)} m³/s, ${alert[s.status] ?? s.status}`,
            time: s.time_utc,
            extra: { river: s.river, basin: s.basin, alert: alert[s.status] ?? s.status ?? null },
          }),
        ),
    );
  },
});
