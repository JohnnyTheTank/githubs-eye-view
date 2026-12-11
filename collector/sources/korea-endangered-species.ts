import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

type Row = (string | number)[];

const WINDOW_DAYS = 60;

/** 20261206 → "2026-12-06" */
const isoDay = (n: number) => `${n}`.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");

export default defineSource({
  id: "korea-endangered-species",
  name: "Endangered species sightings (South Korea)",
  repo: "cirmax82-beep/korea-endangered-species-map",
  category: "nature",
  theme: "wildlife",
  description:
    "Observations of legally protected endangered species in a South Korean district in the past two months (district level only).",
  unit: "observations",
  color: "#e599f7",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ columns?: string[]; obs?: Record<string, Row[]> }>(
      ctx.raw(this.repo, "main", "data/inat-snapshot.json"),
    );
    // Only district and date are read; observers, photos and grid cells are not.
    const gid = d.columns?.indexOf("gid") ?? -1;
    const date = d.columns?.indexOf("date") ?? -1;
    if (!d.obs || gid < 0 || date < 0) throw new Error("inat-snapshot.json: unexpected format");
    const rows = Object.entries(d.obs).flatMap(([taxon, rs]) => rs.map((r) => ({ taxon, r })));
    const latest = rows.reduce((max, { r }) => Math.max(max, Number(r[date])), 0);
    if (!(Date.now() - Date.parse(isoDay(latest)) < 21 * 86_400_000)) throw new Error(`stale: newest ${latest}`);
    const from = Number(
      new Date(Date.parse(isoDay(latest)) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""),
    );

    const districts = new Map<string, { latest: number; species: Map<string, number> }>();
    for (const { taxon, r } of rows) {
      const day = Number(r[date]);
      if (day < from) continue;
      const district = districts.get(String(r[gid])) ?? { latest: 0, species: new Map<string, number>() };
      district.latest = Math.max(district.latest, day);
      district.species.set(taxon, (district.species.get(taxon) ?? 0) + 1);
      districts.set(String(r[gid]), district);
    }

    // District outlines are shipped as a script: `window.KR_SGG = {…};` followed by the provinces.
    const script = await ctx.text(ctx.raw(this.repo, "main", "js/data-sgg.js"));
    const start = script.indexOf("{", script.indexOf("window.KR_SGG"));
    const end = script.indexOf(";\nwindow.", start);
    if (start < 0 || end < 0) throw new Error("data-sgg.js: unexpected format");
    const shapes = JSON.parse(script.slice(start, end)).features as any[];

    const latin = (id: string) => id.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
    return compact(
      shapes.map((f) => {
        const district = districts.get(f.properties.gid);
        if (!district) return undefined;
        const polygons: [number, number][][][] =
          f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
        // Centre of the largest outer ring, so islands do not pull the dot into the sea.
        const ring = polygons.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
        const [lon, lat] = ringCentroid(ring);
        const species = [...district.species].sort((a, b) => b[1] - a[1]);
        const count = species.reduce((sum, [, n]) => sum + n, 0);
        return point(Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000, {
          title: `${f.properties.short} ${f.properties.name}`,
          value: count,
          label: `${species.length} species`,
          time: `${isoDay(district.latest)}T12:00:00Z`,
          extra: {
            species: species.length,
            most_observed: species
              .slice(0, 3)
              .map(([id, n]) => `${latin(id)} (${n})`)
              .join(", "),
          },
        });
      }),
    );
  },
});
