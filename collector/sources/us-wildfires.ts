import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-wildfires",
  name: "Wildfire incidents (US)",
  repo: "githamm/wildfire-data",
  category: "nature",
  theme: "hazards",
  description: "A wildfire that US fire agencies currently list as an incident, with its size and containment.",
  unit: "acres",
  color: "#ff4d00",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "map_data.json"));
    if (!Array.isArray(fc?.features)) throw new Error("map_data.json is not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties;
        if (p.IncidentTypeCategory !== "WF") return undefined;
        const acres = num(p.IncidentSize);
        const size = acres === undefined ? undefined : Math.round(acres * 10) / 10;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: `${p.IncidentName} Fire`,
          value: size,
          label: size === undefined ? undefined : `${size} acres`,
          time: p.ModifiedOnDateTime_dt ? new Date(p.ModifiedOnDateTime_dt).toISOString() : undefined,
          extra: {
            county: p.POOCounty ?? null,
            state: String(p.POOState ?? "").replace("US-", "") || null,
            percent_contained: p.PercentContained ?? null,
            cause: p.FireCause ?? null,
            discovered: p.FireDiscoveryDateTime ? new Date(p.FireDiscoveryDateTime).toISOString().slice(0, 10) : null,
            personnel: p.TotalIncidentPersonnel ?? null,
          },
        });
      }),
    );
  },
});
