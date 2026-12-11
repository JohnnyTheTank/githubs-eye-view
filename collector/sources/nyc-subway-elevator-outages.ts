import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "nyc-subway-elevator-outages",
  name: "NYC subway elevator and escalator outages",
  repo: "joshgreenman1973/nyc-lifts",
  category: "transport",
  theme: "transit",
  description: "A New York subway station where an elevator or escalator is out of service right now.",
  unit: "units out",
  color: "#f4d35e",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/data/lifts.json"));
    if (!Array.isArray(d?.current) || !Array.isArray(d?.stations)) throw new Error("lifts.json: unexpected format");
    const stations = new Map<string, any>(d.stations.map((s: any) => [String(s.id), s]));
    const out = new Map<string, any[]>();
    for (const unit of d.current) {
      const id = String(unit.complex);
      out.set(id, [...(out.get(id) ?? []), unit]);
    }
    return compact(
      [...out].map(([id, units]) => {
        const s = stations.get(id);
        if (!s) return undefined;
        const lifts = units.filter((u) => u.kind === "Elevator").length;
        return point(s.lon, s.lat, {
          title: s.name,
          value: units.length,
          label: `${units.length} out of service`,
          time: d.generated_at,
          extra: {
            elevators_out: lifts,
            escalators_out: units.length - lifts,
            reason: units[0].reason ?? null,
            expected_back: String(units[0].eta ?? "").slice(0, 10) || null,
            serving: String(units[0].serving ?? "").slice(0, 197) || null,
          },
        });
      }),
    );
  },
});
