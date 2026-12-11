import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export default defineSource({
  id: "snotel-swe-percentile",
  name: "Snow drought (SNOTEL)",
  repo: "ajoros/snowdrought",
  category: "nature",
  theme: "weather",
  description:
    "Today's snow water equivalent at each SNOTEL station in the western US, as a percentile of the station's own record for this date.",
  unit: "percentile",
  color: "#b8e1ff",
  license: "unspecified",
  async collect(ctx) {
    const [cur, list] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/snotel_current_swe_percentiles.csv")),
      ctx.text(ctx.raw(this.repo, "main", "data/snotel_station_list.csv")),
    ]);
    const stations = new Map<string, Record<string, string>>();
    for (const s of parseCsv(list)) {
      const st = ctx.gaz.usState(s.State)?.abbr ?? s.State;
      stations.set(`${s.Name}|${st}`, s);
    }
    const rows = parseCsv(cur);
    if (!rows.length || !("Percentile_POR" in rows[0])) throw new Error("unexpected percentile CSV");
    return compact(
      rows.map((r) => {
        const s = stations.get(`${r.Name}|${r.State}`);
        if (!s) return undefined;
        const p = num(r.Percentile_POR);
        return point(s.Longitude, s.Latitude, {
          title: `${r.Name}, ${r.State}`,
          value: p !== undefined ? Math.round(p) : undefined,
          label: p !== undefined ? `${ordinal(Math.round(p))} percentile` : undefined,
          extra: {
            swe_in: num(r.Value) ?? null,
            years_of_record: num(r.Number_of_Observations_POR) ?? null,
            elevation_ft: num(s.Elevation_ft) ?? null,
            station_id: s.ID.trim(),
          },
        });
      }),
    );
  },
});
