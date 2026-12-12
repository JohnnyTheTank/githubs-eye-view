import { compact, defineSource, num, point } from "../lib/define.ts";

interface Aircraft {
  hex?: string;
  flight?: string;
  lat?: number;
  lon?: number;
  alt?: number;
  gs?: number;
  track?: number;
}

export default defineSource({
  id: "gulf-live-flights",
  name: "Live aircraft over the Gulf & MENA",
  repo: "nKOxxx/gulf-watch-v2",
  category: "transport",
  theme: "flights",
  description: "An aircraft heard over the Persian Gulf and Middle East at the latest snapshot.",
  color: "#7fd1ff",
  unit: "feet",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<{ data_time?: number; aircraft?: Aircraft[] }>(
      ctx.raw(this.repo, "main", "public/flights.json"),
    );
    if (!Array.isArray(data.aircraft)) throw new Error("Expected aircraft array in public/flights.json");
    const time = data.data_time ? new Date(data.data_time * 1000).toISOString() : undefined;
    return compact(
      data.aircraft.map((a) => {
        const callsign = (a.flight || "").trim() || a.hex || "Aircraft";
        const alt = num(a.alt);
        const gs = num(a.gs);
        return point(a.lon, a.lat, {
          title: callsign,
          value: alt,
          label: alt !== undefined ? `${Math.round(alt).toLocaleString("en-US")} ft` : undefined,
          time,
          key: a.hex ?? callsign,
          extra: {
            icao24: a.hex ?? null,
            altitude_ft: alt ?? null,
            ground_speed_kn: gs ?? null,
            heading_deg: num(a.track) ?? null,
          },
        });
      }),
    );
  },
});
