import { compact, defineSource, point } from "../lib/define.ts";

const FILE =
  "api.inaturalist.org-v1-observations?taxon_id=123829&per_page=30&order=desc&order_by=observed_on&term_id=17&without_term_value_id=19.json";

export default defineSource({
  id: "california-brown-pelicans",
  name: "Brown pelican sightings (California)",
  repo: "simonw/recent-california-brown-pelicans",
  category: "nature",
  theme: "wildlife",
  description: "One of the latest California brown pelicans photographed and posted to iNaturalist.",
  color: "#e8b4ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", FILE));
    if (!Array.isArray(d?.results)) throw new Error("observations file has no results array");
    return compact(
      d.results.map((r: any) => {
        const [lon, lat] = r.geojson?.coordinates ?? [];
        // Keep only town/region from the free-text place; observers are not in the file's fields we read.
        const place = String(r.place_guess ?? "")
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p && !/\d/.test(p))
          .slice(-3)
          .join(", ");
        const round = (v: number) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
        return point(round(lon), round(lat), {
          title: place ? `Brown pelican, ${place}` : "Brown pelican",
          time: r.time_observed_at ? new Date(r.time_observed_at).toISOString() : undefined,
          url: r.id ? `https://www.inaturalist.org/observations/${r.id}` : undefined,
        });
      }),
    );
  },
});
