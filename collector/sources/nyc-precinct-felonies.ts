import { compact, defineSource, num, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "nyc-precinct-felonies",
  name: "Major felonies per NYC police precinct",
  repo: "joshgreenman1973/nypd-compstat-scraper",
  category: "society",
  theme: "security",
  description:
    "Seven major felonies (from murder to car theft) counted in a New York police precinct over 28 days (CompStat).",
  unit: "felonies in 28 days",
  color: "#ff4d6d",
  license: "unspecified",
  async collect(ctx) {
    const stats = await ctx.json(ctx.raw(this.repo, "main", "data/latest_compstat.json"));
    // Precinct outlines come from the same author's officer explorer.
    const shapes = await ctx.json(
      ctx.raw("joshgreenman1973/nyc-nypd-officer-profiles", "main", "data/precincts.geojson"),
    );
    const centres = new Map<number, [number, number]>();
    for (const f of shapes.features) {
      const polys: [number, number][][][] =
        f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      // The largest part of the precinct, so that islets do not pull the point into the water.
      const main = polys.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
      centres.set(Number(f.properties.precinct ?? f.properties.Precinct), ringCentroid(main));
    }
    return compact(
      Object.entries<any>(stats).map(([name, s]) => {
        const m = /^(\d+)\w\w Precinct$/.exec(name);
        const nr = m
          ? Number(m[1])
          : name === "Midtown South Precinct"
            ? 14
            : name === "Midtown North Precinct"
              ? 18
              : undefined;
        const centre = nr === undefined ? undefined : centres.get(nr);
        if (!centre) return undefined;
        const crimes = Object.entries<any>(s.seven_major_felonies ?? {}).filter(([k]) => !/total/i.test(k));
        if (crimes.length < 7) throw new Error(`${name}: ${crimes.length} felony kinds`);
        const sum = (key: "current_year" | "prior_year") =>
          crimes.reduce((n, [, c]) => n + (num(c.twenty_eight_day?.[key]) ?? 0), 0);
        const now = sum("current_year");
        const [month, day, year] = String(s.report_period.week_end).split("/");
        return point(centre[0], centre[1], {
          title: name,
          value: now,
          label: `${now} felonies in 28 days`,
          time: new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12)).toISOString(),
          extra: {
            same_28_days_year_before: sum("prior_year"),
            ...Object.fromEntries(crimes.map(([k, c]) => [k, num(c.twenty_eight_day?.current_year) ?? null])),
          },
        });
      }),
    );
  },
});
