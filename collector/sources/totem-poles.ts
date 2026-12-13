import { compact, defineSource, point } from "../lib/define.ts";

type Tags = Record<string, string | undefined>;

/**
 * The extract also matches "totem pole" in names, which brings in gift shops, a bay and an airport. Without a tag that
 * says totem pole, only artworks and monuments of that name count.
 */
function isTotemPole(t: Tags): boolean {
  if ([t.artwork_type, t.sculpture_type, t.man_made, t.monument].includes("totem_pole")) return true;
  if (!/totem pole/i.test(t.name ?? "") || t.shop || t.amenity || t.natural) return false;
  return t.tourism === "artwork" || t.historic === "monument";
}

export default defineSource({
  id: "totem-poles",
  name: "Totem poles",
  repo: "mappingmashups/open-totem-map",
  category: "society",
  theme: "culture",
  description: "A totem pole or similar carved pole mapped in OpenStreetMap.",
  color: "#f97362",
  license: "© OpenStreetMap contributors (ODbL); code MIT",
  cadence: "monthly",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("data.geojson is not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const t: Tags = f.properties ?? {};
        if (f.geometry?.type !== "Point" || !isTotemPole(t)) return undefined;
        const [lon, lat] = f.geometry.coordinates;
        const id = t["@id"];
        // Artist names, addresses and free-text notes stay out (ADR 0008).
        return point(lon, lat, {
          title: t.name || "Totem pole",
          key: id,
          url: id ? `https://www.openstreetmap.org/${id}` : undefined,
          extra: { material: t.material ?? null, height_m: t.height ?? null, erected: t.start_date ?? null },
        });
      }),
    );
  },
});
