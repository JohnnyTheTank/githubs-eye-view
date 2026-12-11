import { compact, defineSource, point } from "../lib/define.ts";
import { PORTS } from "./us-border-wait-trucks.ts";

/** Passenger-only crossings that the truck list does not have (approximate, from well-known places). */
const MORE: Record<string, [number, number]> = {
  "535501": [-97.497, 25.899], // Brownsville, B&M
  "535504": [-97.498, 25.901], // Brownsville, Gateway
  "250302": [-115.498, 32.665], // Calexico West
  "230301": [-100.502, 28.707], // Eagle Pass, Bridge I
  "240202": [-106.487, 31.748], // El Paso, Paso del Norte
  "240204": [-106.483, 31.748], // El Paso, Stanton
  "240104": [-106.337, 31.673], // El Paso, Ysleta
  l24501: [-105.838, 31.268], // Fort Hancock
  "230503": [-98.338, 26.08], // Anzalduas
  "230501": [-98.262, 26.096], // Hidalgo
  "230401": [-99.507, 27.5], // Laredo, Bridge I
  "230402": [-99.503, 27.499], // Laredo, Bridge II
  "260401": [-110.94, 31.333], // Nogales, DeConcini
  "260403": [-110.942, 31.333], // Nogales, Morley Gate
  "250601": [-116.938, 32.551], // Otay Mesa
  "230902": [-98.078, 26.068], // Donna
  "260801": [-114.781, 32.486], // San Luis I
  "250401": [-117.03, 32.543], // San Ysidro
};

export default defineSource({
  id: "us-mexico-border-wait-cars",
  name: "Car waits at the US–Mexico border",
  repo: "sbc1-code/borderpulse",
  category: "transport",
  theme: "transit",
  description:
    "Minutes a car or a pedestrian currently waits to enter the United States at each Mexican border crossing.",
  unit: "minutes",
  color: "#ffcf4d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/crossings.json"));
    if (!Array.isArray(d.crossings)) throw new Error("crossings.json: no crossings array");
    return compact(
      d.crossings.map((c: any) => {
        const at = MORE[c.port_number] ?? PORTS[c.port_number];
        if (!at) return undefined;
        const car = c.lanes?.passenger_standard?.delay_minutes;
        const walk = c.lanes?.pedestrian_standard?.delay_minutes;
        const closed = String(c.port_status).toLowerCase() === "closed";
        const value = typeof car === "number" ? car : undefined;
        return point(at[0], at[1], {
          title: c.name,
          value,
          label: value !== undefined ? `${value} min by car` : closed ? "closed" : undefined,
          time: d.fetched_at,
          extra: {
            on_foot_minutes: typeof walk === "number" ? walk : null,
            car_lanes_open: c.lanes?.passenger_standard?.lanes_open ?? null,
            status: c.port_status ?? null,
            hours: c.hours ?? null,
          },
        });
      }),
    );
  },
});
