import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "qld-koala-sightings",
  name: "Queensland koala sightings",
  repo: "stickland-ehp/scrape-qld-koala-sightings",
  category: "nature",
  theme: "wildlife",
  description: "The latest koala sightings reported to the Queensland government, with the animal's condition.",
  unit: "koalas",
  color: "#b8c4ff",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "koala-sightings.json"));
    if (!Array.isArray(fc?.features)) throw new Error("koala-sightings.json: not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat] = f.geometry?.coordinates ?? [];
        const n = typeof p.numberofkoala === "number" && p.numberofkoala > 0 ? p.numberofkoala : 1;
        return point(lon, lat, {
          title: p.locality ? `Koala${n > 1 ? "s" : ""} near ${p.locality}` : `Koala sighting (${n})`,
          value: n,
          label: p.koalacondifinal ?? `${n}`,
          // Some records carry mistyped dates years in the future; drop those.
          time:
            typeof p.sighttime === "number" && p.sighttime < Date.now() + 86_400_000
              ? new Date(p.sighttime).toISOString()
              : undefined,
          extra: { koalas: n, ...pick(p, ["koalacondifinal", "joeypresent", "lga"]) },
        });
      }),
    );
  },
});
