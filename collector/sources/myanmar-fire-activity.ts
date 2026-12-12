import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "myanmar-fire-activity",
  name: "Unusual fire activity in Myanmar",
  repo: "thesithunyein/mee",
  category: "nature",
  theme: "hazards",
  description:
    "A Myanmar township with satellite-detected fires this week, compared with its usual level for the season.",
  unit: "fire index over 7 days",
  color: "#f94144",
  license: "NASA FIRMS (LANCE/ESDIS), open, credit requested; boundaries geoBoundaries (CC BY 4.0); code MIT",
  async collect(ctx) {
    const [areas, shapes, meta] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "web/public/data/areas.json")),
      ctx.json(ctx.raw(this.repo, "main", "web/public/data/townships.geojson")),
      ctx.json(ctx.raw(this.repo, "main", "web/public/data/meta.json")),
    ]);
    if (!Array.isArray(areas) || !Array.isArray(shapes?.features)) throw new Error("unexpected file format");
    const centres = new Map<string, [number, number]>();
    for (const f of shapes.features) {
      const g = f.geometry;
      const rings: [number, number][][] =
        g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((p: [number, number][][]) => p[0]);
      // The largest ring stands for the township.
      const ring = rings.reduce((a, b) => (b.length > a.length ? b : a));
      centres.set(f.properties.area_id, ringCentroid(ring));
    }
    return compact(
      areas.map((a: any) => {
        const c = centres.get(a.area_id);
        if (a.level !== "township" || !c || !(a.r7 > 0)) return undefined;
        return point(c[0], c[1], {
          title: `${a.name}, ${a.state}`,
          value: a.r7,
          label: `${a.r7} (${a.status})`,
          time: meta.last_date,
          extra: { status: a.status, usual_upper_quartile: a.p75, usual_90th_percentile: a.p90 },
        });
      }),
    );
  },
});
