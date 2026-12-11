import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "sf-muni-vehicles",
  name: "San Francisco Muni vehicles",
  repo: "ksitcode00/sf-transit-pulse-site",
  category: "transport",
  theme: "transit",
  description: "Every San Francisco Muni bus, tram and cable car reporting its position in the latest snapshot.",
  unit: "km/h",
  color: "#ff5c5c",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "site/data/live-transit.json"));
    if (!Array.isArray(d.vehicles)) throw new Error("live-transit.json: no vehicles array");
    const time = d.meta?.generated_at;
    return compact(
      d.vehicles.map((v: any) => {
        const kmh = typeof v.speed_mps === "number" ? Math.round(v.speed_mps * 3.6) : undefined;
        return point(v.lon, v.lat, {
          title: v.route_id && v.route_id !== "UNKNOWN" ? `Muni ${v.route_id}` : `Muni vehicle ${v.vehicle_id}`,
          value: kmh,
          label: kmh !== undefined ? `${kmh} km/h` : undefined,
          time,
          extra: {
            vehicle: v.vehicle_id ?? null,
            direction: v.direction_label ?? null,
            heading: typeof v.bearing === "number" ? Math.round(v.bearing) : null,
          },
        });
      }),
    );
  },
});
