import { compact, defineSource, type GeoFeature, num, validLonLat } from "../lib/define.ts";

const iso = (t: string) => `${t.replace(" ", "T")}:00Z`;

export default defineSource({
  id: "tropical-cyclones",
  name: "Tracks of recent tropical cyclones",
  repo: "ApartPassion121/cyclone-ri-warning",
  category: "nature",
  theme: "hazards",
  description:
    "The path of a recent hurricane, typhoon or cyclone up to its last published position, which can be more than a week old. Not a warning service.",
  unit: "knots, strongest wind",
  color: "#b388ff",
  style: "line",
  license: "Public domain, NOAA NCEI IBTrACS (provisional); repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "live_storms.json"));
    if (!Array.isArray(d.storms)) throw new Error("live_storms.json: no storms");
    return compact<GeoFeature>(
      d.storms.map((s: any) => {
        // Split where the path crosses the 180th meridian, or it would run around the globe.
        const parts: [number, number][][] = [[]];
        for (const h of s.history ?? []) {
          const c = validLonLat(h.lon > 180 ? h.lon - 360 : h.lon, h.lat);
          if (!c) continue;
          const last = parts.at(-1)?.at(-1);
          if (last && Math.abs(last[0] - c[0]) > 180) parts.push([]);
          parts.at(-1)?.push(c);
        }
        const lines = parts.filter((p) => p.length > 1);
        if (!lines.length) return undefined;
        const peak = Math.max(0, ...s.history.map((h: any) => num(h.wind_kt) ?? 0));
        const pressures = compact<number>(s.history.map((h: any) => num(h.pres_hpa)));
        return {
          type: "Feature",
          geometry: { type: "MultiLineString", coordinates: lines },
          properties: {
            title: s.name || "Unnamed storm",
            value: peak || undefined,
            label: `last position ${s.time_utc.slice(0, 10)}${peak ? ` · up to ${Math.round(peak * 1.852)} km/h` : ""}`,
            time: iso(s.time_utc),
            key: s.sid,
            extra: {
              ocean: s.basin_name || null,
              started: s.history[0]?.time_utc?.slice(0, 10) ?? null,
              lowest_pressure_hpa: pressures.length ? Math.min(...pressures) : null,
            },
          },
        };
      }),
    );
  },
});
