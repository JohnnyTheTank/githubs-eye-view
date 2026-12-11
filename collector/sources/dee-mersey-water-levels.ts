import { compact, defineSource, point } from "../lib/define.ts";

/**
 * The five gauges this repo follows, with coordinates [lon, lat] from the Environment Agency station API
 * (Chester 067033_TG_148, Liverpool E70124, Ironbridge 067027_TG_127, Farndon 067624_TG_126). Queens Park
 * (SJ46_109, a groundwater borehole at Queen's Park High School, Chester) has no coordinates there: placed by hand.
 */
const GAUGES: Record<string, { lonlat: [number, number]; title: string; kind: string }> = {
  chester: { lonlat: [-2.8828, 53.1872], title: "River Dee at Chester", kind: "river level" },
  farndon: { lonlat: [-2.8791, 53.0831], title: "River Dee at Farndon", kind: "river level" },
  ironbridge: { lonlat: [-2.8714, 53.1341], title: "River Dee at Ironbridge (Eaton)", kind: "river level" },
  liverpool: { lonlat: [-3.0182, 53.4497], title: "Mersey tide at Liverpool", kind: "tide level" },
  queens_park: { lonlat: [-2.8868, 53.1835], title: "Groundwater at Queens Park, Chester", kind: "groundwater level" },
};

/** Gauges whose last reading is older than this are left out. */
const MAX_AGE_DAYS = 7;

export default defineSource({
  id: "dee-mersey-water-levels",
  name: "Water levels on the Dee and Mersey (England)",
  repo: "jpolton/collect_river_levels",
  category: "nature",
  theme: "weather",
  description: "A river, tide or groundwater gauge around Chester and Liverpool with its latest water level.",
  unit: "m",
  color: "#5ee6eb",
  license: "unspecified",
  async collect(ctx) {
    return compact(
      await Promise.all(
        Object.entries(GAUGES).map(async ([key, g]) => {
          const d = await ctx.json(ctx.raw(this.repo, "main", `docs/data/${key}.json`), { maxBytes: 20_000_000 });
          const data = Array.isArray(d?.data) ? d.data : [];
          const last = data[data.length - 1];
          if (!last || typeof last.value !== "number") return undefined;
          if (last.ts_utc * 1000 < Date.now() - MAX_AGE_DAYS * 86_400_000) return undefined;
          // Change against the reading ~24 h earlier.
          const dayAgo = [...data].reverse().find((x: any) => x.ts_utc <= last.ts_utc - 86_400);
          return point(g.lonlat[0], g.lonlat[1], {
            title: g.title,
            value: last.value,
            label: `${last.value.toFixed(2)} m`,
            time: new Date(last.ts_utc * 1000).toISOString(),
            extra: {
              kind: g.kind,
              change_24h_m: dayAgo ? Math.round((last.value - dayAgo.value) * 1000) / 1000 : null,
              agency: d.source ?? null,
            },
          });
        }),
      ),
    );
  },
});
