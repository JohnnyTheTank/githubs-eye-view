import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "route-66-neon-signs",
  name: "Neon signs along Route 66",
  repo: "watmildon/route-66-neon",
  category: "society",
  theme: "culture",
  description: "A neon sign along the historic Route 66 between Chicago and Santa Monica, as mapped in OpenStreetMap.",
  color: "#ff4fd8",
  license: "ODbL 1.0, © OpenStreetMap contributors; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/signs.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("signs.geojson: no features");
    return compact(
      fc.features.map((f: any) => {
        // Only OpenStreetMap's tags: the photos in this file belong to their named photographers.
        const { osm_type: type, osm_id: id, tags = {} } = f.properties ?? {};
        const dark = tags["disused:luminous"] || tags["abandoned:luminous"] || tags.disused;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: tags.name || String(tags.inscription ?? "").replace(/\s*\|\s*/g, " · ") || "Neon sign",
          label: dark ? "no longer lit" : undefined,
          url: type && id ? `https://www.openstreetmap.org/${type}/${id}` : undefined,
          key: `${type}/${id}`,
          extra: pick({ colours: String(tags.colour ?? "").replaceAll(";", ", "), since: tags.start_date }, [
            "colours",
            "since",
          ]),
        });
      }),
    );
  },
});
