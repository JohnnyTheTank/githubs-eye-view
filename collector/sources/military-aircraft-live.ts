import { compact, defineSource, point } from "../lib/define.ts";

/** Operators shown by name; anything else could be a private owner and is left out (ADR 0008). */
const ORGANISATION = /force|navy|army|ministry|government|luftwaffe|marine|police|guard|component|nato|fleet|state/i;

export default defineSource({
  id: "military-aircraft-live",
  name: "Military aircraft in the air (ADS-B)",
  repo: "StefanIsMe/worldsitrep-flight-data",
  category: "transport",
  theme: "flights",
  description:
    "A military or state aircraft where community ADS-B receivers last heard it, from the latest snapshot; aircraft that do not broadcast are missing.",
  color: "#9fe870",
  license: "ODbL 1.0 (data from adsb.lol)",
  async collect(ctx) {
    const d = await ctx.json<{ collectedAt: string; aircraft: any[] }>(
      ctx.raw(this.repo, "main", "flight-data/latest.json"),
    );
    if (!Array.isArray(d.aircraft) || !d.aircraft.length) throw new Error("latest.json: no aircraft");
    return compact(
      d.aircraft.map((a) =>
        point(a.lng, a.lat, {
          title: a.callsign || a.registration || `ICAO ${a.hex}`,
          label: a.type || undefined,
          time: a.observedAt ?? d.collectedAt,
          url: `https://adsb.lol/?icao=${a.hex}`,
          key: String(a.hex),
          extra: {
            aircraft_type: a.type ?? null,
            operator: ORGANISATION.test(a.registeredOwner ?? "") ? a.registeredOwner : null,
            country: a.country ?? null,
            altitude_ft: typeof a.telemetry?.altitudeFeet === "number" ? a.telemetry.altitudeFeet : null,
            speed_kt: typeof a.telemetry?.groundSpeedKnots === "number" ? a.telemetry.groundSpeedKnots : null,
          },
        }),
      ),
    );
  },
});
