import { compact, defineSource, point } from "../lib/define.ts";

const KINDS: Record<string, string> = {
  fountain: "drinking fountain",
  spring: "spring",
  tap: "water tap",
  point: "water point",
};
const OSM: Record<string, string> = { n: "node", w: "way", r: "relation" };

export default defineSource({
  id: "greece-drinking-water",
  name: "Fountains, taps and springs in Greece",
  repo: "AntelopeCode/greece-water-map",
  category: "infrastructure",
  theme: "culture",
  description:
    "A drinking fountain, water tap or spring in Greece, as mapped in OpenStreetMap. Whether the water is safe to drink is mostly not recorded.",
  color: "#4cc9f0",
  license: "ODbL 1.0, © OpenStreetMap contributors; repo unspecified",
  cadence: "static",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "water.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("water.geojson: no features");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        if (p.drinking_water === "no") return undefined;
        const kind = KINDS[p.kind] ?? "water point";
        const type = OSM[String(p.osm)[0]];
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p["name:en"] || p.name || kind[0].toUpperCase() + kind.slice(1),
          label: kind,
          url: type ? `https://www.openstreetmap.org/${type}/${String(p.osm).slice(1)}` : undefined,
          key: p.osm,
          extra: { drinkable: p.drinking_water || "not recorded" },
        });
      }),
    );
  },
});
