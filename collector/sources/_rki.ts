/** Shared bits for the Robert Koch Institute open-data sources (state level). */

/** Approximate centres of the German states [lon, lat], keyed by their official two-digit id. */
export const GERMAN_STATES: Record<string, { name: string; lon: number; lat: number }> = {
  "01": { name: "Schleswig-Holstein", lon: 9.7, lat: 54.19 },
  "02": { name: "Hamburg", lon: 10.0, lat: 53.55 },
  "03": { name: "Lower Saxony", lon: 9.4, lat: 52.77 },
  "04": { name: "Bremen", lon: 8.8, lat: 53.08 },
  "05": { name: "North Rhine-Westphalia", lon: 7.55, lat: 51.48 },
  "06": { name: "Hesse", lon: 9.03, lat: 50.61 },
  "07": { name: "Rhineland-Palatinate", lon: 7.45, lat: 49.91 },
  "08": { name: "Baden-Württemberg", lon: 9.0, lat: 48.54 },
  "09": { name: "Bavaria", lon: 11.4, lat: 48.95 },
  "10": { name: "Saarland", lon: 6.95, lat: 49.38 },
  "11": { name: "Berlin", lon: 13.4, lat: 52.5 },
  "12": { name: "Brandenburg", lon: 13.4, lat: 52.13 },
  "13": { name: "Mecklenburg-Western Pomerania", lon: 12.55, lat: 53.77 },
  "14": { name: "Saxony", lon: 13.4, lat: 51.05 },
  "15": { name: "Saxony-Anhalt", lon: 11.7, lat: 52.0 },
  "16": { name: "Thuringia", lon: 11.03, lat: 50.9 },
};

/** Monday of an ISO week written like "2026-W49", as a date string. */
export function isoWeekStart(week: string): string | undefined {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!m) return undefined;
  const jan4 = Date.UTC(Number(m[1]), 0, 4);
  const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 86_400_000;
  return new Date(monday + (Number(m[2]) - 1) * 7 * 86_400_000).toISOString().slice(0, 10);
}
