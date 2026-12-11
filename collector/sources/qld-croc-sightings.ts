import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "qld-croc-sightings",
  name: "Crocodile sightings in Queensland",
  repo: "stickland-ehp/scrape-qld-croc-sightings",
  category: "nature",
  theme: "wildlife",
  description:
    "A crocodile sighting reported to the Queensland Government that wildlife officers are currently handling.",
  color: "#2ee86b",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "croc-sightings.json"));
    if (fc?.type !== "FeatureCollection" || !Array.isArray(fc.features)) {
      throw new Error("croc-sightings.json: not a FeatureCollection");
    }
    const iso = (ms: unknown) => (num(ms) ? new Date(num(ms)!).toISOString() : undefined);
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat] = f.geometry?.coordinates ?? [];
        return point(lon, lat, {
          title: `${p.species ? `${p.species} crocodile` : "Crocodile"} sighting, ${p.lga ?? "Queensland"}`,
          label: p.publicstatus,
          time: iso(p.sighttime),
          url: "https://www.qld.gov.au/environment/plants-animals/animals/crocodiles",
          extra: pick(
            {
              status: p.publicstatus,
              info: p.publicinfo,
              management_unit: p.managementunit,
              sighting_id: p.sightingid,
              reported: iso(p.created_date),
            },
            ["status", "info", "management_unit", "sighting_id", "reported"],
          ),
        });
      }),
    );
  },
});
