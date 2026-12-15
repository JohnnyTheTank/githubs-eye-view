import { compact, defineSource, num, point } from "../lib/define.ts";

interface FlightFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    icao24?: string;
    callsign?: string;
    origin_country?: string;
    altitude_m?: number;
    velocity_ms?: number;
    heading?: number;
    on_ground?: boolean;
  };
}

export default defineSource({
  id: "france-live-flights",
  name: "Live aircraft over France",
  repo: "ziiiipr/sky_check",
  category: "transport",
  theme: "flights",
  description: "An aircraft heard in French airspace via the OpenSky Network at the latest snapshot.",
  color: "#7fd1ff",
  unit: "m",
  license: "OpenSky Network data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json<{ features?: FlightFeature[] }>(ctx.raw(this.repo, "main", "docs/data/flights.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("Expected features array in docs/data/flights.geojson");
    return compact(
      fc.features.map((f) => {
        const p = f.properties ?? {};
        if (p.on_ground) return undefined;
        const callsign = (p.callsign || "").trim() || p.icao24 || "Aircraft";
        const alt = num(p.altitude_m);
        const speedKmh = p.velocity_ms !== undefined ? Math.round(p.velocity_ms * 3.6) : undefined;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: callsign,
          value: alt,
          label: alt !== undefined ? `${Math.round(alt).toLocaleString("en-US")} m` : undefined,
          key: p.icao24 ?? callsign,
          extra: {
            icao24: p.icao24 ?? null,
            origin_country: p.origin_country ?? null,
            altitude_m: alt !== undefined ? Math.round(alt) : null,
            speed_kmh: speedKmh ?? null,
            heading_deg: num(p.heading) !== undefined ? Math.round(num(p.heading)!) : null,
          },
        });
      }),
    );
  },
});
