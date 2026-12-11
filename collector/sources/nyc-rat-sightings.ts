import { compact, defineSource, type GeoFeature, MAX_FEATURES, point } from "../lib/define.ts";

/** Rounds to ~100 m: sightings are often reported at a home address. */
const coarse = (v: number) => Math.round(v * 1000) / 1000;

/** Keep the most recent months until about this many points. */
const TARGET = 6000;

export default defineSource({
  id: "nyc-rat-sightings",
  name: "NYC rat sightings",
  repo: "vitalcity-nyc/rat-map",
  category: "society",
  theme: "wildlife",
  description: "A rat sighting reported to New York City's 311 line in the most recent months.",
  color: "#c2a878",
  style: "heat",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "docs/data/points_recent.json"));
    if (!Array.isArray(list) || !Array.isArray(list[0]))
      throw new Error("points_recent.json: expected [lat, lon, month] rows");
    const months = [...new Set(list.map((p: any[]) => String(p[2])))].sort().reverse();
    const keep = new Set<string>();
    let n = 0;
    for (const m of months) {
      if (n >= TARGET) break;
      keep.add(m);
      n += list.filter((p: any[]) => p[2] === m).length;
    }
    const out: GeoFeature[] = compact(
      list
        .filter((p: any[]) => keep.has(String(p[2])))
        .map((p: any[]) =>
          point(coarse(p[1]), coarse(p[0]), { title: "Rat sighting", label: String(p[2]), time: `${p[2]}-01` }),
        ),
    );
    // Newest first; over the feature cap the oldest are dropped.
    return out
      .sort((a, b) => String(b.properties.time).localeCompare(String(a.properties.time)))
      .slice(0, MAX_FEATURES);
  },
});
