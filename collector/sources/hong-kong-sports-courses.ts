import { compact, defineSource, point } from "../lib/define.ts";

const BRANCH = "master";
const norm = (s: string) =>
  s
    .replace(/\(.*?\)/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export default defineSource({
  id: "hong-kong-sports-courses",
  name: "Hong Kong sports courses with free places",
  repo: "Cyruschu430/hk-city-monitor",
  category: "society",
  theme: "culture",
  description: "A Hong Kong leisure venue with public sports courses that still have places to book.",
  unit: "places free",
  color: "#b8f200",
  license:
    "Hong Kong Government open data (attribution required), source: Leisure and Cultural Services Department of the HKSAR via data.gov.hk; code AGPL-3.0",
  async collect(ctx) {
    const [courses, venues] = await Promise.all([
      ctx.json<any[]>(ctx.raw(this.repo, BRANCH, "data/smartplay_activities.json")),
      ctx.json(ctx.raw(this.repo, BRANCH, "data/lcsd_facilities.geojson")),
    ]);
    if (!Array.isArray(courses) || !Array.isArray(venues?.features)) throw new Error("smartplay: unexpected shape");
    const at = new Map<string, [number, number]>();
    for (const f of venues.features) {
      const name = f.properties?.Name_en;
      if (name && f.geometry?.type === "Point") at.set(norm(name), f.geometry.coordinates);
    }
    const today = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
    const open = new Map<string, any[]>();
    for (const c of courses) {
      // A course can come without a venue; it cannot be placed.
      if (!c.venue_en) continue;
      if (!(c.left > 0) || String(c.end) < today) continue;
      const list = open.get(c.venue_en) ?? [];
      list.push(c);
      open.set(c.venue_en, list);
    }
    const features = compact(
      [...open].map(([venue, list]) => {
        const c = at.get(norm(venue));
        if (!c) return undefined;
        const places = list.reduce((s, x) => s + x.left, 0);
        return point(c[0], c[1], {
          title: venue,
          value: places,
          label: `${places} places free`,
          extra: {
            courses_with_places: list.length,
            sports: [...new Set(list.map((x) => x.type_en))].slice(0, 8).join(", "),
            district: list[0].district_en ?? null,
          },
        });
      }),
    );
    if (!features.length) throw new Error("smartplay: no venue could be located");
    return features;
  },
});
