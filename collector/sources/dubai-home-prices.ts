import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Approximate centres [lon, lat] of Dubai communities, keyed by the Land Department's area names.
 * Typed in from general map knowledge; areas whose location is unclear are left out.
 */
const AREAS: Record<string, [number, number]> = {
  "MADINAT AL MATAAR": [55.161, 24.896],
  "JUMEIRAH VILLAGE CIRCLE": [55.209, 25.06],
  "BUSINESS BAY": [55.268, 25.185],
  "DUBAI LAND RESIDENCE COMPLEX": [55.386, 25.092],
  MAJAN: [55.32, 25.092],
  "PALM DEIRA": [55.315, 25.3],
  ARJAN: [55.24, 25.06],
  "CITY OF ARABIA": [55.3, 25.052],
  "JUMEIRAH VILLAGE TRIANGLE": [55.188, 25.047],
  "DUBAI PRODUCTION CITY": [55.19, 25.035],
  "DUBAI SPORTS CITY": [55.222, 25.039],
  "DUBAI INVESTMENT PARK FIRST": [55.155, 24.99],
  "AL KHAIRAN FIRST": [55.352, 25.205],
  "BURJ KHALIFA": [55.276, 25.194],
  "AL FURJAN": [55.146, 25.027],
  "JUMEIRAH LAKES TOWERS": [55.143, 25.071],
  "MOTOR CITY": [55.238, 25.047],
  "DUBAI MARINA": [55.14, 25.08],
  "DUBAI SOUTH": [55.156, 24.87],
  "INTERNATIONAL CITY PH 1": [55.408, 25.165],
  "INTERNATIONAL CITY PH 2 & 3": [55.422, 25.157],
  "SILICON OASIS": [55.378, 25.121],
  "SAMA AL JADAF": [55.335, 25.214],
  "DUBAI INVESTMENT PARK SECOND": [55.185, 24.975],
  "DAMAC HILLS": [55.252, 25.025],
  "AL SATWA": [55.272, 25.222],
  "DUBAI SCIENCE PARK": [55.243, 25.077],
  "MEYDAN ONE": [55.305, 25.158],
  "DUBAI MARITIME CITY": [55.267, 25.268],
  "DUBAI CREEK HARBOUR": [55.345, 25.196],
  "DUBAI STUDIO CITY": [55.247, 25.033],
  "DUBAI HILLS": [55.245, 25.113],
  "DISCOVERY GARDENS": [55.138, 25.04],
  "SOBHA HEARTLAND": [55.31, 25.18],
  "PALM JUMEIRAH": [55.138, 25.112],
  "AL WASL": [55.256, 25.199],
  LIWAN: [55.37, 25.095],
  "TECOM SITE A": [55.175, 25.097],
  "DUBAI INDUSTRIAL CITY": [55.09, 24.87],
  "ZAABEEL SECOND": [55.298, 25.215],
  "TOWN SQUARE": [55.29, 25.006],
  "JADDAF WATERFRONT": [55.34, 25.222],
  "JUMEIRAH BEACH RESIDENCE": [55.133, 25.078],
  "THE GREENS": [55.172, 25.093],
};

export default defineSource({
  id: "dubai-home-prices",
  name: "Home prices in Dubai districts",
  repo: "artinbahmani/tex-data",
  category: "society",
  theme: "economy",
  description:
    "Median price per square foot of homes sold in a Dubai district this year, from Land Department records.",
  unit: "AED per sq ft",
  color: "#f4c542",
  license: "free to republish with attribution (data.tex.ae)",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/dubai-areas-2026.csv"));
    // The first line is a quoted note with the licence and the date.
    const start = text.indexOf("area,");
    const generated = /generated (\d{4}-\d{2}-\d{2})/.exec(text.slice(0, start))?.[1];
    const rows = parseCsv(text.slice(start));
    if (start < 0 || !rows.length || !("median_psf" in rows[0])) throw new Error("dubai-areas: unexpected format");
    return compact(
      rows.map((r) => {
        const at = AREAS[r.area];
        const psf = num(r.median_psf);
        if (!at || !psf) return undefined;
        const share = num(r.offplan_share);
        return point(at[0], at[1], {
          title: r.area.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
          value: psf,
          label: `AED ${psf.toLocaleString("en-US")} per sq ft`,
          time: generated ? new Date(generated).toISOString() : undefined,
          url: "https://data.tex.ae",
          extra: {
            sales_this_year: num(r.sales) ?? null,
            median_price_aed: num(r.median_price) ?? null,
            off_plan_percent: share === undefined ? null : Math.round(share * 100),
          },
        });
      }),
    );
  },
});
