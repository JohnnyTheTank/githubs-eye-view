import { defineSource, type GeoFeature } from "../lib/define.ts";
import { ADSB_DAY_REPO, type DayFlights, latestDay } from "./_adsb-day.ts";
import { arcGeometry, tally } from "./_air-space.ts";

/** ICAO type codes that only armed forces fly. */
const TYPES = /^(C17|C130|C30J|C5M|A400|C295|CN35|C27J|K35R|K35E|E3CF|E3TF|P8|R135|E6|B52|C2)$/;
/** Callsign prefixes of air forces and navies. */
const FORCES: Record<string, string> = {
  RCH: "US Air Mobility Command",
  CNV: "US Navy",
  RRR: "Royal Air Force",
  CFC: "Royal Canadian Air Force",
  GAF: "German Air Force",
  IAM: "Italian Air Force",
  CTM: "French Air and Space Force",
  FAF: "French Air Force",
  BAF: "Belgian Air Component",
  PLF: "Polish Air Force",
  ASY: "Royal Australian Air Force",
  IFC: "Indian Air Force",
  NAF: "Royal Netherlands Air Force",
  HUF: "Hungarian Air Force",
  SVF: "Swedish Air Force",
};

export default defineSource({
  id: "military-transport-flights",
  name: "Military transport flights",
  repo: ADSB_DAY_REPO,
  category: "transport",
  theme: "flights",
  description:
    "Flights by air-force transport, tanker and patrol aircraft that broadcast their position on one day (military flying is often not visible).",
  unit: "flights that day",
  style: "line",
  color: "#b6e35a",
  license: "ODbL-1.0",
  async collect(ctx) {
    const d = await latestDay<DayFlights>(ctx, "flights");
    const legs = new Map<string, { from: string; to: string; types: string[]; forces: string[] }>();
    for (const [callsign, , type, dep, arr] of d.f) {
      const force = FORCES[callsign.slice(0, 3)];
      if (!dep || !arr || dep === arr || (!force && !TYPES.test(type))) continue;
      const key = `${dep}-${arr}`;
      const leg = legs.get(key) ?? { from: dep, to: arr, types: [], forces: [] };
      leg.types.push(type || "unknown type");
      if (force) leg.forces.push(force);
      legs.set(key, leg);
    }
    const out: GeoFeature[] = [];
    for (const leg of legs.values()) {
      const a = ctx.gaz.airport(leg.from);
      const b = ctx.gaz.airport(leg.to);
      if (!a || !b) continue;
      const types = tally(leg.types).map(([t]) => t);
      out.push({
        type: "Feature",
        geometry: arcGeometry([a.lon, a.lat], [b.lon, b.lat]),
        properties: {
          title: `${a.city || a.name} → ${b.city || b.name}`,
          value: leg.types.length,
          label: `${types.slice(0, 2).join(", ")} × ${leg.types.length}`,
          time: d.day,
          extra: {
            airports: `${leg.from} → ${leg.to}`,
            aircraft_types: types.join(", "),
            air_force: tally(leg.forces)
              .map(([f]) => f)
              .join(", "),
          },
        },
      });
    }
    return out;
  },
});
