import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "texas-wildfires",
  name: "Wildfires (Texas A&M Forest Service)",
  repo: "DallasMorningNews/scraper_tswildfire",
  category: "nature",
  theme: "hazards",
  description: "A recent wildfire reported by the Texas A&M Forest Service, with its size and containment.",
  unit: "acres",
  color: "#ff7a00",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/live/most_recent.csv")), ",");
    if (rows.length && !("statusname" in rows[0] && "lat" in rows[0])) throw new Error("unexpected columns");
    return compact(
      rows.map((r) => {
        if (r.categoryType !== "Wildfire" || (r.publicvisibility && r.publicvisibility !== "Visible")) return undefined;
        const size = num(r.size);
        const contained = num(r.containment);
        return point(r.lng, r.lat, {
          title: `${r.name} fire`,
          value: size,
          label: size === undefined ? undefined : `${size} ${r.sizeunit?.toLowerCase() || "acres"}`,
          time: r.statustimestamp || undefined,
          extra: {
            status: r.statusname || null,
            county: r.admindivision || null,
            percent_contained: contained ?? null,
            first_reported: r.firsttimestatus?.slice(0, 10) || null,
          },
        });
      }),
    );
  },
});
