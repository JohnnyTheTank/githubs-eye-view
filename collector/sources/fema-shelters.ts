import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "fema-shelters",
  name: "Open emergency shelters (FEMA)",
  repo: "simonw/scrape-fema-shelters",
  category: "society",
  theme: "hazards",
  description:
    "An emergency shelter currently open in the US, from FEMA's National Shelter System; often empty when no disaster is under way.",
  unit: "people sheltered",
  color: "#5ce1e6",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "fema-shelters.json"));
    if (fc?.type !== "FeatureCollection" || !Array.isArray(fc.features)) {
      throw new Error("fema-shelters.json: not a FeatureCollection");
    }
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat] = f.geometry?.coordinates ?? [p.LONGITUDE, p.LATITUDE];
        const pop = num(p.TOTAL_POPULATION);
        return point(lon, lat, {
          title: p.SHELTER_NAME ?? "Shelter",
          value: pop,
          label: pop !== undefined ? `${pop} ${pop === 1 ? "person" : "people"}` : p.SHELTER_STATUS,
          time: fc.timeStamp,
          // A shelter is a public facility (school, church hall), so its address is fine to show.
          extra: pick(
            {
              city: [p.CITY, p.STATE].filter(Boolean).join(", "),
              address: p.ADDRESS,
              status: p.SHELTER_STATUS,
              organisation: p.ORG_NAME,
              evacuation_capacity: num(p.EVACUATION_CAPACITY),
              pets: p.PET_ACCOMMODATIONS_CODE,
              wheelchair_accessible: p.WHEELCHAIR_ACCESSIBLE,
            },
            ["city", "address", "status", "organisation", "evacuation_capacity", "pets", "wheelchair_accessible"],
          ),
        });
      }),
    );
  },
});
