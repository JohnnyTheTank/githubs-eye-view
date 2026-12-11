import { compact, defineSource, pick, point } from "../lib/define.ts";

const LEVEL: Record<string, number> = { "Emergency Warning": 3, "Watch and Act": 2, Advice: 1 };

export default defineSource({
  id: "queensland-bushfires",
  name: "Bushfire warnings (Queensland)",
  repo: "stickland-ehp/scrape-qld-bushfire-incidents",
  category: "nature",
  theme: "hazards",
  description: "A current vegetation fire that the Queensland Fire Department has published a notice or warning for.",
  unit: "0 = information, 1 = advice, 2 = watch and act, 3 = emergency",
  color: "#ff3d00",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "incidents.json"));
    if (!Array.isArray(fc?.features)) throw new Error("incidents.json is not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties;
        // Permitted burns are lit on purpose, often on private land.
        if (String(p.GroupedType).includes("PERMITTED")) return undefined;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p.WarningTitle,
          value: LEVEL[p.WarningLevel] ?? 0,
          label: p.WarningLevel,
          time: p.ItemDateTimeLocal_ISO || p.PublishDateLocal_ISO,
          url: "https://www.fire.qld.gov.au/Current-Incidents",
          extra: pick(p, ["CallToAction", "WarningArea", "GroupedType"]),
        });
      }),
    );
  },
});
