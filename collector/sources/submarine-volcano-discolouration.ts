import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, type GeoFeature, num, point } from "../lib/define.ts";

/** Classes the database counts as volcanic or possibly volcanic. */
const CLASSES: Record<string, string> = {
  known: "during a documented eruption",
  likely: "likely volcanic",
  possible: "possibly volcanic",
};
const PHENOMENA: Record<string, string> = {
  dw: "discoloured water",
  fl: "floating matter",
  nl: "new land",
  th: "hot pixels",
  sc: "changed water colour",
  ap: "band in the air",
};
const DAYS = 90;

export default defineSource({
  id: "submarine-volcano-discolouration",
  name: "Underwater volcanoes seen stirring",
  repo: "geoign/submarine-volcano-activity",
  category: "nature",
  theme: "hazards",
  description:
    "A shallow submarine volcano where satellites saw discoloured water, pumice or new land in the past three months. Fumihiko Ikegami (Ikegami GeoResearch), CC BY 4.0; classes and review states can change when detections are re-reviewed.",
  unit: "km² of discoloured water",
  color: "#5dffb0",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const csv = async (path: string) => parseCsv(await ctx.text(ctx.raw(this.repo, "main", path)));
    const [areas, cross, legacy, live] = await Promise.all([
      csv("db/areas.csv"),
      csv("db/crosswalk.csv"),
      csv("db/legacy/episodes.csv"),
      csv("db/live/episodes.csv"),
    ]);
    if (!live[0]?.episode_id || !areas[0]?.area_id) throw new Error("submarine volcano tables: unexpected columns");
    const areaById = new Map(areas.map((a) => [a.area_id, a]));
    const areaOfZone = new Map(cross.map((c) => [`${c.source}|${c.zone_id}`, c.area_id]));
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);

    // The latest qualifying episode of each area, from both monitoring systems.
    const latest = new Map<string, Record<string, string>>();
    for (const [part, rows] of [
      ["legacy", legacy],
      ["live", live],
    ] as const) {
      for (const e of rows) {
        if (!CLASSES[e.class] || e.end < since) continue;
        const zone = e.zone_id.replace(/-LS$/, "");
        const area = areaOfZone.get(`${part}|${zone}`) ?? (areaById.has(zone) ? zone : undefined);
        if (!area) continue;
        const have = latest.get(area);
        if (!have || e.end > have.end) latest.set(area, e);
      }
    }

    return compact(
      [...latest].map(([id, e]): GeoFeature | undefined => {
        const a = areaById.get(id);
        if (!a) return undefined;
        const seen = e.phenomena
          .split("+")
          .map((p) => PHENOMENA[p] ?? p)
          .join(", ");
        const km2 = num(e.max_dw_km2);
        const summit = num(a.top_elev_m);
        return point(a.lon, a.lat, {
          title: a.name || `Unnamed seamount (${id})`,
          value: km2,
          label: `${seen}, ${CLASSES[e.class]}`,
          time: e.end,
          url: `https://geoign.github.io/submarine-volcano-activity/area.html?id=${encodeURIComponent(id)}`,
          extra: {
            first_seen: e.start,
            last_seen: e.end,
            summit_depth_m: summit !== undefined && summit < 0 ? -summit : null,
            satellites: e.sensors || null,
            review: e.review_status === "human-reviewed" ? "checked by the author" : "AI-assisted, not checked",
            note: "A research record, not an official volcano warning",
          },
        });
      }),
    );
  },
});
