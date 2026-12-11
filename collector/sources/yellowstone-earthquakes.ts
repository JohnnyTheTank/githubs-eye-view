import { compact, defineSource, point } from "../lib/define.ts";

/** nearestTown is a Python dict printed as a string: "{'town': 'Garden City, UT', 'bearing': 'SW', 'distanceKM': 12.09}" */
function nearest(s: unknown): string | undefined {
  if (typeof s !== "string") return undefined;
  const town = /'town':\s*'([^']+)'/.exec(s)?.[1];
  const bearing = /'bearing':\s*'([^']+)'/.exec(s)?.[1];
  const km = Number(/'distanceKM':\s*([\d.]+)/.exec(s)?.[1]);
  if (!town) return undefined;
  return Number.isFinite(km) ? `${Math.round(km)} km ${bearing ?? ""} of ${town}`.replace("  ", " ") : town;
}

export default defineSource({
  id: "yellowstone-earthquakes",
  name: "Yellowstone region earthquakes",
  repo: "richardsondev/yellowstone-seismic-events",
  category: "nature",
  theme: "hazards",
  description:
    "An earthquake recorded by the University of Utah and Montana networks around Yellowstone and the Intermountain West in the past two weeks.",
  unit: "magnitude",
  color: "#ffb347",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data.json"));
    if (!Array.isArray(d?.events)) throw new Error("data.json has no events array");
    return compact(
      d.events
        .slice()
        .sort((a: any, b: any) => b.originTimeUtc - a.originTimeUtc)
        .map((e: any) =>
          point(e.longitudeDeg, e.latitudeDeg, {
            title: nearest(e.nearestTown) ?? "Earthquake near Yellowstone",
            value: e.magnitude,
            label: `M${Number(e.magnitude).toFixed(1)}`,
            time: new Date(e.originTimeUtc * 1000).toISOString(),
            extra: { depth_km: e.depthKm ?? null, network: e.authority ?? null, id: e.identifier ?? null },
          }),
        ),
    );
  },
});
