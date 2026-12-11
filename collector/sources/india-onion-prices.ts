import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** State as Agmarknet writes it → capital city used as the dot's position. */
const CAPITALS: Record<string, string> = {
  "Andhra Pradesh": "Vijayawada",
  "Arunachal Pradesh": "Itanagar",
  Assam: "Guwahati",
  Bihar: "Patna",
  Chandigarh: "Chandigarh",
  Chattisgarh: "Raipur",
  Chhattisgarh: "Raipur",
  Goa: "Panaji",
  Gujarat: "Ahmedabad",
  Haryana: "Chandigarh",
  "Himachal Pradesh": "Shimla",
  "Jammu and Kashmir": "Srinagar",
  Jharkhand: "Ranchi",
  Karnataka: "Bengaluru",
  Keralam: "Thiruvananthapuram",
  Kerala: "Thiruvananthapuram",
  "Madhya Pradesh": "Bhopal",
  Maharashtra: "Mumbai",
  Manipur: "Imphal",
  Meghalaya: "Shillong",
  Mizoram: "Aizawl",
  Nagaland: "Kohima",
  "NCT of Delhi": "Delhi",
  Delhi: "Delhi",
  Odisha: "Bhubaneswar",
  Pondicherry: "Puducherry",
  Punjab: "Ludhiana",
  Rajasthan: "Jaipur",
  Sikkim: "Gangtok",
  "Tamil Nadu": "Chennai",
  Telangana: "Hyderabad",
  Tripura: "Agartala",
  "Uttar Pradesh": "Lucknow",
  Uttarakhand: "Dehradun",
  Uttrakhand: "Dehradun",
  "West Bengal": "Kolkata",
};

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export default defineSource({
  id: "india-onion-prices",
  name: "Onion prices in India",
  repo: "arunjadhav009/Green-source-agmarket",
  category: "society",
  theme: "economy",
  description: "Median wholesale price of a kilogram of onions across the farm markets of an Indian state (Agmarknet).",
  unit: "INR/kg",
  color: "#e56bff",
  license: "unspecified",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "data/agmarket")).filter((f) =>
      /^\d{4}-\d\d-\d\d\.csv$/.test(f.name),
    );
    const newest = files.at(-1);
    if (!newest) throw new Error("no daily CSV in data/agmarket");
    const day = newest.name.slice(0, 10);
    if (!(Date.now() - Date.parse(day) < 14 * 86_400_000)) throw new Error(`stale: last day ${day}`);
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", newest.path)));
    const states = new Map<string, number[]>();
    for (const r of rows) {
      // Prices are rupees per quintal (100 kg).
      const modal = num(r.modal_price);
      if (modal === undefined || modal < 200 || modal > 30_000) continue;
      const list = states.get(r.state) ?? [];
      list.push(modal / 100);
      states.set(r.state, list);
    }
    const out = compact(
      [...states].map(([state, prices]) => {
        const capital = CAPITALS[state];
        const at = capital ? ctx.gaz.city(capital, "IN") : undefined;
        if (!at) return undefined;
        const mid = Math.round(median(prices) * 10) / 10;
        return point(at.lon, at.lat, {
          title: `Onions · ${state}`,
          value: mid,
          label: `₹${mid}/kg`,
          time: `${day}T12:00:00+05:30`,
          url: "https://agmarknet.gov.in/",
          extra: { markets: prices.length, cheapest: Math.min(...prices), dearest: Math.max(...prices) },
        });
      }),
    );
    if (out.length < 10) throw new Error(`only ${out.length} states`);
    return out;
  },
});
