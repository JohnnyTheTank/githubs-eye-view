import { type GeoFeature, point, type SourceContext } from "../lib/define.ts";

export const OCEANUS_REPO = "Umwelt-AU/OceanusCharts";

/**
 * Ships of the given AIS classes from the OceanusCharts snapshot. Only commercial classes are ever
 * asked for, so private yachts (class "Other") stay off the map. The upstream `owner` field is broken
 * scraper output and is not used.
 */
export async function oceanusShips(ctx: SourceContext, classes: string[], limit = 3000): Promise<GeoFeature[]> {
  const d = await ctx.json(ctx.raw(OCEANUS_REPO, "main", "data/vessels.json"));
  if (!Array.isArray(d.vessels)) throw new Error("vessels.json: no vessels array");
  const wanted = new Set(classes);
  const picked = d.vessels
    .filter((v: any) => wanted.has(v.vessel_class) && typeof v.lon === "number")
    .sort((a: any, b: any) => (b.speed ?? 0) - (a.speed ?? 0))
    .slice(0, limit);
  const out: GeoFeature[] = [];
  for (const v of picked) {
    const speed = typeof v.speed === "number" && v.speed <= 50 ? v.speed : undefined;
    const destination = String(v.destination ?? "")
      .replace(/^-+$/, "")
      .trim();
    const f = point(v.lon, v.lat, {
      title: String(v.name ?? "").trim() || `MMSI ${v.mmsi}`,
      value: speed,
      label: speed !== undefined ? `${speed} kn` : undefined,
      time: v.ts ? new Date(v.ts * 1000).toISOString() : undefined,
      extra: {
        class: v.vessel_class,
        destination: destination || null,
        flag: v.flag_name || null,
        length_m: v.length_m || null,
        draught_m: v.draught || null,
        mmsi: v.mmsi ?? null,
      },
    });
    if (f) out.push(f);
  }
  return out;
}
