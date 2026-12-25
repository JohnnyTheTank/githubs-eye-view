import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Column prefix → country; the Italian columns are the northern bidding zone only.
 * The Netherlands is left out: ENTSO-E reports only ~0.5 TWh of Dutch solar for 2024,
 * against ~22 TWh from the national statistics office (CBS), so the share would be wrong.
 */
const ZONES: Record<string, { cc: string; name?: string; at?: [number, number] }> = {
  PT: { cc: "PT" },
  ES: { cc: "ES" },
  FR: { cc: "FR" },
  DE_LU: { cc: "DE", name: "Germany and Luxembourg" },
  IT_NORD: { cc: "IT", name: "Northern Italy", at: [9.9, 45.5] },
  BE: { cc: "BE" },
  PL: { cc: "PL" },
  AT: { cc: "AT" },
  DK_1: { cc: "DK", name: "West Denmark", at: [9.2, 56.1] },
  FI: { cc: "FI" },
  GR: { cc: "GR" },
  HU: { cc: "HU" },
  RO: { cc: "RO" },
  CZ: { cc: "CZ" },
};

export default defineSource({
  id: "europe-wind-solar-share",
  name: "Wind and solar share in Europe",
  repo: "josepaulonunes/european-electricity-tracker",
  category: "infrastructure",
  theme: "energy",
  description:
    "Share of a European grid's electricity demand covered by wind and solar over the latest 24 hours of data.",
  unit: "% of demand",
  color: "#8dff6a",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/europe_production.csv"));
    const rows = parseCsv(tailCsv(text, 96));
    if (!rows.length || !("PT_load" in rows[0])) throw new Error("unexpected europe_production.csv");
    return compact(
      Object.entries(ZONES).map(([code, z]) => {
        // The latest 24 hours for which this zone has demand and both generation figures.
        const full = rows.filter(
          (r) =>
            num(r[`${code}_load`]) && num(r[`${code}_wind`]) !== undefined && num(r[`${code}_solar`]) !== undefined,
        );
        const day = full.slice(-24);
        if (day.length < 24) return undefined;
        const end = new Date(day[day.length - 1].time_utc.replace(" ", "T"));
        if (!(Date.now() - end.getTime() < 7 * 86_400_000)) return undefined;
        const sum = (k: string) => day.reduce((n, r) => n + (num(r[`${code}_${k}`]) ?? 0), 0);
        const load = sum("load");
        const wind = (100 * sum("wind")) / load;
        const solar = (100 * sum("solar")) / load;
        const place = z.at ? { lon: z.at[0], lat: z.at[1], name: z.name } : ctx.gaz.country(z.cc);
        if (!place) return undefined;
        const share = Math.round(wind + solar);
        return point(place.lon, place.lat, {
          title: z.name ?? place.name ?? code,
          value: share,
          label: `${share}% wind + solar`,
          time: end.toISOString(),
          url: `https://github.com/${this.repo}`,
          extra: {
            wind_percent: Math.round(wind),
            solar_percent: Math.round(solar),
            average_demand_mw: Math.round(load / day.length),
          },
        });
      }),
    );
  },
});
