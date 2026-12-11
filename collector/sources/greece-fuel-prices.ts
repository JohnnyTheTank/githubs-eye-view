import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Prefecture as spelled upstream → [lon, lat] of its capital. */
const PREFECTURES: Record<string, [string, number, number]> = {
  ETOLOAKARNANIAS: ["Aetolia-Acarnania", 21.41, 38.62],
  ARGOLIDAS: ["Argolis", 22.8, 37.57],
  ARKADIAS: ["Arcadia", 22.37, 37.51],
  ARTAS: ["Arta", 20.99, 39.16],
  ACHAIAS: ["Achaea", 21.73, 38.25],
  VIOTIAS: ["Boeotia", 22.88, 38.44],
  GREVENON: ["Grevena", 21.43, 40.08],
  DRAMAS: ["Drama", 24.15, 41.15],
  DODEKANISON: ["Dodecanese", 28.22, 36.44],
  EVROU: ["Evros", 25.87, 40.85],
  EVVIAS: ["Euboea", 23.6, 38.46],
  EVRYTANIAS: ["Evrytania", 21.8, 38.91],
  ZAKYNTHOU: ["Zakynthos", 20.9, 37.79],
  ILIAS: ["Elis", 21.44, 37.68],
  IMATHIAS: ["Imathia", 22.2, 40.52],
  IRAKLIOU: ["Heraklion", 25.13, 35.34],
  THESPROTIAS: ["Thesprotia", 20.27, 39.5],
  THESSALONIKIS: ["Thessaloniki", 22.94, 40.64],
  IOANNINON: ["Ioannina", 20.85, 39.67],
  KAVALAS: ["Kavala", 24.41, 40.94],
  KARDITSAS: ["Karditsa", 21.92, 39.36],
  KASTORIAS: ["Kastoria", 21.27, 40.52],
  KERKYRAS: ["Corfu", 19.92, 39.62],
  KEFALLONIAS: ["Kefalonia", 20.49, 38.18],
  KILKIS: ["Kilkis", 22.87, 40.99],
  KOZANIS: ["Kozani", 21.79, 40.3],
  KORINTHOU: ["Corinthia", 22.93, 37.94],
  KYKLADON: ["Cyclades", 24.94, 37.44],
  LAKONIAS: ["Laconia", 22.43, 37.07],
  LARISAS: ["Larissa", 22.42, 39.64],
  LASITHIOU: ["Lasithi", 25.72, 35.19],
  LESVOU: ["Lesbos", 26.55, 39.11],
  LEFKADAS: ["Lefkada", 20.71, 38.83],
  MAGNISIAS: ["Magnesia", 22.95, 39.36],
  MESSINIAS: ["Messenia", 22.11, 37.04],
  XANTHIS: ["Xanthi", 24.89, 41.13],
  PELLAS: ["Pella", 22.05, 40.8],
  PIERIAS: ["Pieria", 22.51, 40.27],
  PREVEZAS: ["Preveza", 20.75, 38.96],
  RETHYMNOU: ["Rethymno", 24.47, 35.37],
  RODOPIS: ["Rhodope", 25.4, 41.12],
  SAMOU: ["Samos", 26.97, 37.75],
  SERRON: ["Serres", 23.55, 41.09],
  TRIKALON: ["Trikala", 21.77, 39.56],
  FTHIOTIDAS: ["Phthiotis", 22.43, 38.9],
  FLORINAS: ["Florina", 21.41, 40.78],
  FOKIDAS: ["Phocis", 22.38, 38.53],
  CHALKIDIKIS: ["Chalkidiki", 23.44, 40.38],
  CHANION: ["Chania", 24.02, 35.51],
  CHIOU: ["Chios", 26.14, 38.37],
  ATHINON: ["Athens", 23.73, 37.98],
  "ANATOLIKIS ATTIKIS": ["East Attica", 23.88, 37.95],
  "DYTIKIS ATTIKIS": ["West Attica", 23.55, 38.05],
  "PIREOS KE NISON": ["Piraeus and islands", 23.65, 37.94],
};

export default defineSource({
  id: "greece-fuel-prices",
  name: "Greek fuel prices",
  repo: "iMEdD-Lab/fuel_prices_data",
  category: "society",
  theme: "economy",
  description: "Average pump price of a litre of unleaded 95 in a Greek prefecture on the latest observatory report.",
  unit: "€/litre",
  color: "#6ea8ff",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "prefectures/latest_only/pref_latest.csv")));
    if (!rows.length || !("unleaded_95" in rows[0])) throw new Error("unexpected pref_latest.csv");
    return compact(
      rows.map((r) => {
        const p = PREFECTURES[r.prefecture_eng];
        const price = num(r.unleaded_95);
        if (!p || price === undefined) return undefined;
        // Dates are day-month-year.
        const [d, m, y] = r.date.split("-");
        const time = new Date(`${y}-${m}-${d}T12:00:00Z`);
        if (!(Date.now() - time.getTime() < 14 * 86_400_000)) return undefined;
        return point(p[1], p[2], {
          title: p[0],
          value: price,
          label: `€${price.toFixed(3)} unleaded`,
          time: time.toISOString(),
          url: "http://www.fuelprices.gr/",
          extra: {
            unleaded_100: num(r.unleaded_100) ?? null,
            diesel: num(r.diesel_driving) ?? null,
            autogas: num(r.autogas) ?? null,
          },
        });
      }),
    );
  },
});
