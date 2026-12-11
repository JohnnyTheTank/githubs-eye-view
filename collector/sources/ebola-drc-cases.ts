import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const DRC = "Democratic Republic of the Congo";
/** Approximate province centres, for the Congolese provinces the line list names. */
const PROVINCES: Record<string, [number, number]> = {
  Ituri: [29.9, 1.6],
  "Nord-Kivu": [29.1, -0.4],
  "Sud-Kivu": [28.4, -3.0],
  "Haut-Uele": [28.4, 3.2],
  "Bas Uele": [24.8, 3.8],
  Tshopo: [25.2, 0.6],
  Maniema: [26.3, -3.0],
  Tanganyika: [28.0, -6.0],
  "Nord Ubangi": [22.4, 3.9],
  "Sud Ubangi": [19.5, 2.9],
  Mongala: [21.4, 2.0],
  Equateur: [19.0, 0.0],
  Kinshasa: [15.3, -4.35],
};

export default defineSource({
  id: "ebola-drc-cases",
  name: "Ebola 2026 confirmed cases",
  repo: "globaldothealth/outbreak-data",
  category: "society",
  theme: "health",
  description:
    "Confirmed cases of the 2026 Bundibugyo Ebola outbreak, counted per province (or country outside DR Congo).",
  unit: "confirmed cases",
  color: "#f72585",
  license: "MIT",
  async collect(ctx) {
    const rows = parseCsv(
      await ctx.text(ctx.raw(this.repo, "main", "Ebola BVD/Data/Ebola BVD 2026 linelist - PUBLIC VIEW.csv")),
      ",",
    );
    if (!rows[0] || !("Location_Admin0" in rows[0])) throw new Error("Ebola line list: unexpected columns");
    const areas = new Map<
      string,
      { country: string; province: string; cases: number; deaths: number; zones: Map<string, number>; last: string }
    >();
    // Only counts leave this function; the line list's per-person columns are never copied.
    for (const r of rows) {
      if (r.Case_status !== "confirmed") continue;
      const country = r.Location_Admin0?.trim();
      if (!country) continue;
      const province = country === DRC ? (r["Location Admin1"]?.trim() ?? "") : "";
      const key = province || country;
      const a = areas.get(key) ?? { country, province, cases: 0, deaths: 0, zones: new Map(), last: "" };
      a.cases++;
      if (r.Outcome === "Death") a.deaths++;
      const zone = r["Health zone"]?.trim();
      if (zone) a.zones.set(zone, (a.zones.get(zone) ?? 0) + 1);
      const day = r.Date_confirmation ?? "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && day > a.last) a.last = day;
      areas.set(key, a);
    }
    if (areas.size === 0) throw new Error("Ebola line list: no confirmed cases");
    return compact(
      [...areas.entries()].map(([name, a]) => {
        const c = ctx.gaz.country(a.country);
        const at = PROVINCES[a.province] ?? (c ? ([c.lon, c.lat] as [number, number]) : undefined);
        if (!at) return undefined;
        const top = [...a.zones.entries()].sort((x, y) => y[1] - x[1])[0];
        return point(at[0], at[1], {
          title: a.province ? `${name} province, DR Congo` : name,
          value: a.cases,
          label: `${a.cases} confirmed`,
          time: a.last || undefined,
          extra: {
            deaths_recorded: a.deaths,
            health_zones: a.zones.size,
            most_affected_zone: top ? `${top[0]} (${top[1]})` : null,
          },
        });
      }),
    );
  },
});
