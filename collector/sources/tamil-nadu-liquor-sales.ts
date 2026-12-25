import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** District spellings the gazetteer may not know → [lon, lat] of the district town. */
const EXTRA: Record<string, [number, number]> = {
  Ariyalur: [79.08, 11.14],
  Chengalpattu: [79.98, 12.69],
  Coimbatore: [76.96, 11.02],
  Kallakurichi: [78.96, 11.74],
  Kancheepuram: [79.7, 12.83],
  Sivagangai: [78.48, 9.85],
  Thiruchirappalli: [78.69, 10.79],
  Thirupathur: [78.57, 12.5],
  Kanniyakumari: [77.43, 8.18],
  Krishnagiri: [78.21, 12.52],
  Mayiladuthurai: [79.65, 11.1],
  Nagapattinam: [79.84, 10.77],
  Nilgiris: [76.7, 11.41],
  Perambalur: [78.88, 11.23],
  Ramanathapuram: [78.83, 9.37],
  Ranipet: [79.33, 12.93],
  Sivaganga: [78.48, 9.85],
  Tenkasi: [77.31, 8.96],
  "The Nilgiris": [76.7, 11.41],
  Theni: [77.48, 10.01],
  Thoothukkudi: [78.13, 8.76],
  Thoothukudi: [78.13, 8.76],
  Thiruvallur: [79.91, 13.14],
  Tiruvallur: [79.91, 13.14],
  Tiruvarur: [79.64, 10.77],
  Thiruvarur: [79.64, 10.77],
  Tirupathur: [78.57, 12.5],
  Tirupattur: [78.57, 12.5],
  Viluppuram: [79.49, 11.94],
  Villupuram: [79.49, 11.94],
  Virudhunagar: [77.96, 9.58],
};

export default defineSource({
  id: "tamil-nadu-liquor-sales",
  name: "Tamil Nadu state liquor sales",
  repo: "reclaimchennai/tasmac-ledger",
  category: "society",
  theme: "economy",
  description:
    "Sales of a Tamil Nadu district's state-run liquor shops on the latest published day, estimated from shelf stock.",
  unit: "rupees sold per day",
  color: "#e0a3ff",
  license:
    "Public government data, credit: TASMAC, TNGIS and MoSPI (publishers) and TASMAC Ledger by Reclaim Chennai (collection); code MIT",
  cadence: "monthly",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "opendata/sales/daily_district.csv"));
    const rows = parseCsv(tailCsv(text, 600));
    if (!rows.length || !("sales_rupees" in rows[0])) throw new Error("unexpected daily_district.csv");
    const day =
      rows
        .map((r) => r.day)
        .sort()
        .at(-1) ?? "";
    // The open data is exported by hand, about once a month.
    if (!(Date.now() - Date.parse(day) < 45 * 86_400_000)) throw new Error(`stale: latest day ${day}`);
    const districts = new Map<string, { rupees: number; bottles: number; by: Record<string, number> }>();
    for (const r of rows) {
      if (r.day !== day) continue;
      const d = districts.get(r.district) ?? { rupees: 0, bottles: 0, by: {} };
      const bottles = num(r.bottles) ?? 0;
      d.rupees += num(r.sales_rupees) ?? 0;
      d.bottles += bottles;
      d.by[r.category.toLowerCase()] = bottles;
      districts.set(r.district, d);
    }
    return compact(
      [...districts].map(([name, d]) => {
        const extra = EXTRA[name];
        const at = extra ? { lon: extra[0], lat: extra[1] } : ctx.gaz.city(name, "IN");
        if (!at) return undefined;
        const crore = Math.round(d.rupees / 1e5) / 100;
        return point(at.lon, at.lat, {
          title: `${name} district`,
          value: Math.round(d.rupees),
          label: `₹${crore} crore · ${d.bottles} bottles`,
          time: `${day}T12:00:00+05:30`,
          url: "https://tasmac.reclaimchennai.city",
          // Bottles per drink category, the seven largest.
          extra: {
            day,
            ...Object.fromEntries(
              Object.entries(d.by)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 7),
            ),
          },
        });
      }),
    );
  },
});
