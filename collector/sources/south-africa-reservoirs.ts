import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { RESERVOIR_REPO } from "./_global-reservoirs.ts";
import { SOUTH_AFRICA } from "./_reservoir-positions.ts";

const DIR = "data/southafrica/dws_weekly/timeseries";
const PROVINCES: Record<string, string> = {
  EC: "Eastern Cape",
  FS: "Free State",
  G: "Gauteng",
  KN: "KwaZulu-Natal",
  LP: "Limpopo",
  M: "Mpumalanga",
  NC: "Northern Cape",
  NW: "North West",
  WCo: "Western Cape",
  WCw: "Western Cape",
};

/** "HansMerensky" -> "Hans Merensky", "~Sterkfontein" -> "Sterkfontein" (a leading ~ or & marks a footnote). */
function cleanName(raw: string): string {
  return raw
    .replace(/^[~&]+/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
}

export default defineSource({
  id: "south-africa-reservoirs",
  name: "Reservoirs in South Africa",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description:
    "A dam in the weekly State of the Reservoirs bulletin of South Africa's water department and how full it is.",
  unit: "% of capacity",
  color: "#34d399",
  license:
    "unspecified: data of the Department of Water and Sanitation (South Africa), which asks to be named as source and limits use to academic, research and personal purposes; read from the CC BY 4.0 mirror reservoirs.earth",
  async collect(ctx) {
    const files = (await ctx.listDir(RESERVOIR_REPO, "main", DIR)).filter((f) => /_\d{8}\.csv$/.test(f.name));
    const newest = files.at(-1);
    if (!newest) throw new Error(`no weekly bulletin in ${DIR}`);
    const rows = parseCsv(await ctx.text(ctx.raw(RESERVOIR_REPO, "main", newest.path)), ",");
    const stamp = /(\d{4})(\d{2})(\d{2})\.csv$/.exec(newest.name)!;
    const date = `${stamp[1]}-${stamp[2]}-${stamp[3]}`;
    // A weekly bulletin: older than three weeks means the feed has stopped.
    if (Date.now() - Date.parse(date) > 21 * 86_400_000) throw new Error(`newest bulletin is from ${date}`);
    return compact(
      rows.map((r) => {
        const pos = SOUTH_AFRICA[r.station_id!];
        const pct = num(r.pct_full);
        if (!pos || pct === undefined || pct < 0 || pct > 200) return undefined;
        const name = cleanName(r.reservoir ?? "");
        return point(pos[0], pos[1], {
          title: `${name} dam`,
          value: pct,
          label: `${Math.round(pct)}% full`,
          time: date,
          extra: {
            river: r.river || null,
            province: PROVINCES[r.prov ?? ""] ?? null,
            full_supply_capacity_million_m3: num(r.fsc_mcm) ?? null,
            stored_million_m3: num(r.water_mcm) ?? null,
            a_week_ago_percent: num(r.pct_last_week) ?? null,
            a_year_ago_percent: num(r.pct_last_year) ?? null,
            station: r.station_id ?? null,
          },
        });
      }),
    );
  },
});
