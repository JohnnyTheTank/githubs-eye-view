import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "seattle-bus-stop-changes",
  name: "Bus stops closed or moved (Seattle area)",
  repo: "ClaytonSasaki/BusStopChanges_KingCountyMetro",
  category: "transport",
  theme: "transit",
  description: "A King County Metro bus stop that is closed, moved or on a changed route, now or soon.",
  color: "#ff7ab8",
  license: "MIT",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/active_alerts.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("active_alerts.geojson: no features");
    // One entry per stop and alert; keep one marker per stop and count the alerts on it.
    const stops = new Map<string, any[]>();
    for (const f of fc.features) {
      const id = String(f.properties.stop_id);
      stops.set(id, [...(stops.get(id) ?? []), f]);
    }
    return compact(
      [...stops.values()].map((alerts) => {
        const f = alerts.find((a) => a.properties.status === "ongoing") ?? alerts[0];
        const p = f.properties;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p.stop_name,
          label: `${p.alert_type} (${p.status})`,
          url: "https://kingcounty.gov/en/dept/metro/rider-tools/service-advisories",
          extra: pick({ notice: p.header, alerts: alerts.length, stop_id: p.stop_id }, ["notice", "alerts", "stop_id"]),
        });
      }),
    );
  },
});
