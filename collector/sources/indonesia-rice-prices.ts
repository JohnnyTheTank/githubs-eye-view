import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Province as the price board writes it → capital city used as the dot's position. */
const CAPITALS: Record<string, string> = {
  Aceh: "Banda Aceh",
  Bali: "Denpasar",
  Banten: "Serang",
  Bengkulu: "Bengkulu",
  "DI Yogyakarta": "Yogyakarta",
  "DKI Jakarta": "Jakarta",
  Gorontalo: "Gorontalo",
  Jambi: "Jambi City",
  "Jawa Barat": "Bandung",
  "Jawa Tengah": "Semarang",
  "Jawa Timur": "Surabaya",
  "Kalimantan Barat": "Pontianak",
  "Kalimantan Selatan": "Banjarmasin",
  "Kalimantan Tengah": "Palangkaraya",
  "Kalimantan Timur": "Samarinda",
  "Kalimantan Utara": "Tarakan",
  "Kepulauan Bangka Belitung": "Pangkalpinang",
  "Kepulauan Riau": "Batam",
  Lampung: "Bandar Lampung",
  Maluku: "Ambon",
  "Maluku Utara": "Ternate",
  "Nusa Tenggara Barat": "Mataram",
  "Nusa Tenggara Timur": "Kupang",
  Papua: "Jayapura",
  "Papua Barat": "Manokwari",
  Riau: "Pekanbaru",
  "Sulawesi Barat": "Mamuju",
  "Sulawesi Selatan": "Makassar",
  "Sulawesi Tengah": "Palu",
  "Sulawesi Tenggara": "Kendari",
  "Sulawesi Utara": "Manado",
  "Sumatera Barat": "Padang",
  "Sumatera Selatan": "Palembang",
  "Sumatera Utara": "Medan",
};

export default defineSource({
  id: "indonesia-rice-prices",
  name: "Rice prices in Indonesia",
  repo: "pedacitodecielo-lab/indonesia-food-price-monitor",
  category: "society",
  theme: "economy",
  description: "Latest price of a kilogram of medium-quality rice at traditional markets of an Indonesian province.",
  unit: "IDR/kg",
  color: "#f7f1b5",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "public/kpi_latest.csv")));
    const rice = rows.filter((r) => r.commodity === "Beras Kualitas Medium I");
    if (!rice.length) throw new Error("kpi_latest.csv: no medium rice rows");
    const percent = (v: string | undefined) => {
      const n = num(v);
      return n === undefined ? null : Math.round(n * 1000) / 10;
    };
    const out = compact(
      rice.map((r) => {
        const capital = CAPITALS[r.region];
        const price = num(r.price_now);
        // Mamuju is below the gazetteer's size limit (approximate town centre).
        const at = capital === "Mamuju" ? { lon: 118.89, lat: -2.68 } : capital && ctx.gaz.city(capital, "ID");
        if (!at || price === undefined) return undefined;
        if (!(Date.now() - Date.parse(r.as_of) < 14 * 86_400_000)) return undefined;
        return point(at.lon, at.lat, {
          title: `Rice · ${r.region}`,
          value: price,
          label: `Rp ${Math.round(price).toLocaleString("en-US")}/kg`,
          time: `${r.as_of}T12:00:00+07:00`,
          url: "https://www.bi.go.id/hargapangan",
          extra: { month_change_percent: percent(r.mom), year_change_percent: percent(r.yoy) },
        });
      }),
    );
    if (out.length < 20) throw new Error(`only ${out.length} fresh provinces`);
    return out;
  },
});
