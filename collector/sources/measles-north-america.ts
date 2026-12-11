import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "measles-north-america",
  name: "Measles cases, North America",
  repo: "sethmund/measles-map",
  category: "society",
  theme: "health",
  description:
    "Confirmed measles cases this outbreak season in a Canadian province, Mexican state or US county (US health regions that are not a county are left out).",
  unit: "confirmed cases",
  color: "#ff7b54",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "measles_na_update.csv")));
    if (!rows.length || !("Combined_Key" in rows[0]) || !("Confirmed" in rows[0])) {
      throw new Error("measles_na_update.csv: unexpected columns");
    }
    return compact(
      rows.map((r) => {
        const cases = num(r.Confirmed);
        if (!cases) return undefined;
        let lon = num(r.Long_);
        let lat = num(r.Lat);
        if (!lon || !lat) {
          // US rows come without coordinates: "Alachua, Florida" → county centre.
          if (r.Country_Region !== "US") return undefined;
          const county = ctx.gaz.usCountyByName(r.Combined_Key.split(",")[0].trim(), r.Province_State);
          if (!county) return undefined;
          lon = county.lon;
          lat = county.lat;
        }
        return point(lon, lat, {
          title: r.Combined_Key,
          value: cases,
          label: `${cases} cases`,
          time: r.Last_Update ? new Date(`${r.Last_Update.replace(" ", "T")}Z`).toISOString() : undefined,
          extra: {
            country: r.Country_Region,
            deaths: num(r.Deaths) ?? null,
            active: num(r.Active) || null,
          },
        });
      }),
    );
  },
});
