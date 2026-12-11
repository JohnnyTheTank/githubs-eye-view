import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "milwaukee-power-outages",
  name: "Power outages around Milwaukee",
  repo: "tmoody1973/mke-power-outage-tracker",
  category: "infrastructure",
  theme: "energy",
  description: "A We Energies outage in south-east Wisconsin seen on the utility's map in the last three days.",
  unit: "customers affected",
  color: "#f6e05e",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/outage_events.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("outage_events.geojson: no features");
    const cutoff = Date.now() - 3 * 86_400_000;
    const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
    return compact(
      (fc.features as any[]).map((f) => {
        const p = f.properties ?? {};
        if (!(Date.parse(p.last_seen_at) >= cutoff)) return undefined;
        const [lon, lat] = f.geometry.coordinates;
        // About 1 km of precision: a one-customer outage must not point at a home.
        return point(lon.toFixed(2), lat.toFixed(2), {
          title: `${titleCase(String(p.city ?? "Outage"))}, ${titleCase(String(p.county ?? ""))} County`,
          value: p.max_affected_customers,
          label: `${p.max_affected_customers} customers · ${p.still_active ? "ongoing" : "restored"}`,
          time: p.first_seen_at,
          url: "https://www.we-energies.com/outagemap/",
          extra: pick(p, ["cause", "off_time", "last_seen_at", "zip"]),
        });
      }),
    );
  },
});
