import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** SNOTEL station coordinates from the NRCS station list (via ajoros/snowdrought). */
const STATIONS: Record<string, [number, number]> = {
  "679:WA:SNTL": [-121.74765, 46.78265], // Paradise
  "1085:WA:SNTL": [-121.5343, 46.86954], // Cayuse Pass
  "642:WA:SNTL": [-121.4827, 46.90585], // Morse Lake
  "418:WA:SNTL": [-121.46464, 47.01872], // Corral Pass
  "375:WA:SNTL": [-121.33058, 46.81003], // Bumping Ridge
  "1257:WA:SNTL": [-121.83044, 46.64336], // Skate Creek
  "941:WA:SNTL": [-121.95232, 46.92833], // Mowich
  "928:WA:SNTL": [-121.58778, 47.06565], // Huckleberry Creek
  "672:WA:SNTL": [-121.44213, 47.37406], // Olallie Meadows
  "420:WA:SNTL": [-121.67138, 47.27666], // Cougar Mountain
};

export default defineSource({
  id: "rainier-snowpack",
  name: "Mount Rainier snowpack",
  repo: "bdgroves/rainier-snowpack",
  category: "nature",
  theme: "weather",
  description:
    "Latest snow water equivalent at the SNOTEL stations around Mount Rainier, compared with the median for the date.",
  unit: "inches SWE",
  color: "#e0f7ff",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/processed/snotel_daily.csv")));
    if (!rows.length || !("swe_in" in rows[0])) throw new Error("unexpected snotel_daily.csv");
    // Newest row with a measured SWE per station (today's row is often still empty).
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (num(r.swe_in) === undefined) continue;
      const prev = latest.get(r.station_triplet);
      if (!prev || r.date >= prev.date) latest.set(r.station_triplet, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const c = STATIONS[r.station_triplet];
        if (!c) return undefined;
        const swe = num(r.swe_in) ?? 0;
        const med = num(r.median_swe_in);
        const pct = med ? Math.round((swe / med) * 100) : undefined;
        return point(c[0], c[1], {
          title: `${r.station_name} SNOTEL`,
          value: swe,
          label: `${swe} in SWE${pct !== undefined ? ` (${pct}% of median)` : ""}`,
          time: `${r.date}T12:00:00Z`,
          url: `https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=${r.station_triplet.split(":")[0]}`,
          extra: {
            snow_depth_in: num(r.depth_in) ?? null,
            median_swe_in: med ?? null,
            temp_f: num(r.temp_f) ?? null,
            precip_wytd_in: num(r.precip_wytd_in) ?? null,
            elevation_ft: num(r.elevation_ft) ?? null,
          },
        });
      }),
    );
  },
});
