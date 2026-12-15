import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Coordinates [lon, lat] and English names of the 11 radiation monitoring posts around the Belarusian NPP
 * (Astravets / BelAES), from OpenStreetMap / Belhydromet station locations.
 */
const STATIONS: Record<string, { name: string; coords: [number, number] }> = {
  "Белорусская АЭС": { name: "Belarusian NPP (Astravets)", coords: [26.091, 54.759] },
  Чехи: { name: "Chekhi", coords: [26.063, 54.739] },
  Маркуны: { name: "Markuny", coords: [26.152, 54.769] },
  Ольховка: { name: "Alkhovkа", coords: [26.135, 54.703] },
  Свирь: { name: "Svir", coords: [26.397, 54.852] },
  Подольцы: { name: "Padoltsy", coords: [26.038, 54.832] },
  Гоза: { name: "Hoza", coords: [26.028, 54.716] },
  Ворона: { name: "Varona", coords: [25.995, 54.684] },
  Вороняны: { name: "Varanyany", coords: [25.925, 54.736] },
  Чернишки: { name: "Charnishki", coords: [26.183, 54.812] },
  Рымдюры: { name: "Rymdziuny", coords: [26.188, 54.677] },
};

function parseDateTime(dateStr?: string, timeStr?: string): string | undefined {
  if (!dateStr) return undefined;
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateStr.trim());
  if (!m) return undefined;
  const t = timeStr?.trim() || "00:00:00";
  return `${m[3]}-${m[2]}-${m[1]}T${t}Z`;
}

export default defineSource({
  id: "belarus-npp-radiation",
  name: "Radiation monitors around Belarusian NPP",
  repo: "monometa/belaesby_radiation_level",
  category: "nature",
  theme: "environment",
  description:
    "The latest gamma radiation dose rate measured at one of 11 monitoring posts around the Belarusian nuclear power plant.",
  color: "#e879f9",
  unit: "µSv/h",
  license: "BelAES / Belhydromet public monitoring data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "radiation.csv"));
    const rows = parseCsv<Record<string, string>>(tailCsv(csv, 20));
    const latest = [...rows].reverse().find((r) => r.date && r.time);
    if (!latest) throw new Error("No valid radiation rows found in radiation.csv");
    const time = parseDateTime(latest.date, latest.time);
    return compact(
      Object.entries(STATIONS).map(([col, info]) => {
        const value = num(latest[col]);
        if (value === undefined || value <= 0) return undefined;
        return point(info.coords[0], info.coords[1], {
          title: info.name,
          value,
          label: `${value} µSv/h`,
          time,
          key: col,
          extra: {
            dose_rate_usv_h: value,
            local_name: col,
          },
        });
      }),
    );
  },
});
