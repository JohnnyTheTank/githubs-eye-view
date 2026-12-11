import { compact, defineSource, pick, point } from "../lib/define.ts";

/**
 * Gauge villages of the flowtrail paddling sections, approximate village centres
 * (from well-known place coordinates; the gauges sit in or next to these villages).
 */
const STATIONS: Record<string, [number, number]> = {
  Overath: [7.28, 50.93],
  Müsch: [6.82, 50.385],
  Weine: [8.6, 51.54],
  Broeleck: [7.4, 50.8],
  Manfort: [7.01, 51.03],
  Helmarshausen: [9.47, 51.585],
  Aßlar: [8.46, 50.59],
  Auhammer: [8.67, 51.0],
  Nessenberg: [9.2, 51.93],
  Menden: [7.8, 51.44],
  Densborn: [6.55, 50.18],
  Biedenkopf: [8.53, 50.91],
  Altena: [7.67, 51.3],
  Kickenbach: [8.06, 51.14],
  Belecke: [8.33, 51.48],
  Michelstadt: [9.0, 49.68],
  Ottbergen: [9.3, 51.72],
  Niederflorstadt: [8.87, 50.32],
  Echtershausen: [6.43, 49.97],
  Prümzurlay: [6.44, 49.87],
  Meschede: [8.28, 51.35],
  Dedenborn: [6.36, 50.57],
  Linnich: [6.27, 50.98],
  Betzdorf: [7.87, 50.79],
  Eitorf: [7.45, 50.77],
  Hoffnungsthal: [7.21, 50.88],
  Mulartshütte: [6.2, 50.7],
  Stephansohl: [7.58, 51.17],
  Wenholthausen: [8.19, 51.28],
  Friedrichsthal: [7.41, 50.53],
  Opladen: [7.01, 51.07],
};

const STATUS: Record<string, { value?: number; label: string }> = {
  too_low: { value: 1, label: "too low" },
  ok: { value: 2, label: "barely paddleable" },
  good: { value: 3, label: "good to paddle" },
  high: { value: 4, label: "high water" },
  danger: { value: 5, label: "dangerous (flood)" },
  unknown: { label: "unknown" },
};

export default defineSource({
  id: "flowtrail-paddling",
  name: "Paddleable rivers in western Germany",
  repo: "3ddruck12/flowtrail-pegel",
  category: "nature",
  theme: "weather",
  description:
    "Whether a whitewater paddling section is too low, paddleable, high or dangerous, based on its river gauge.",
  unit: "1 too low, 2 barely, 3 good, 4 high, 5 dangerous",
  color: "#2ee6a6",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "pegel.json"));
    if (!Array.isArray(d.sections)) throw new Error("pegel.json has no sections");
    return compact(
      d.sections.map((s: any) => {
        const c =
          STATIONS[s.station] ??
          (() => {
            const city = ctx.gaz.city(s.station, "DE");
            return city ? ([city.lon, city.lat] as [number, number]) : undefined;
          })();
        if (!c) return undefined;
        const st = STATUS[s.status] ?? { label: String(s.status ?? "unknown").replace(/_/g, " ") };
        return point(c[0], c[1], {
          title: `${s.river} at ${s.station}`,
          value: st.value,
          label: st.label,
          time: d.updated_at,
          url: s.station_link ?? undefined,
          extra: {
            ...pick(s, ["current", "ideal_min", "ideal_max", "flood_class", "state"]),
            ...(s.current != null ? { unit: "cm" } : {}),
          },
        });
      }),
    );
  },
});
