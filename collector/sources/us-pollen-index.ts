import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";
import type { Gazetteer } from "../lib/gazetteer.ts";

/** "Bowling Green Kentucky" → "Bowling Green, Kentucky" (the state is the last one or two words). */
function withComma(city: string, gaz: Gazetteer): string {
  const w = city.split(" ");
  for (const n of [2, 1]) {
    if (w.length > n && gaz.usState(w.slice(-n).join(" ")))
      return `${w.slice(0, -n).join(" ")}, ${w.slice(-n).join(" ")}`;
  }
  return city;
}

export default defineSource({
  id: "us-pollen-index",
  name: "Pollen index (US cities)",
  repo: "muzakandpotatoes/pollen_data",
  category: "nature",
  theme: "environment",
  description: "A US city with its latest daily pollen index on a 0–12 scale.",
  unit: "pollen index 0–12",
  color: "#d4ff3f",
  license: "unspecified",
  async collect(ctx) {
    const [csv, coords] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/collated.csv")),
      ctx.json<Record<string, { lat: number; lon: number }>>(ctx.raw(this.repo, "main", "data/station_coords.json")),
    ]);
    // Wide table: one row per day, columns "<City State> (raw)" and "<City State> (smoothed)". Only the last days matter.
    const rows = parseCsv(tailCsv(csv, 7));
    if (rows.length === 0) throw new Error("collated.csv is empty");
    const out = [];
    for (const [city, c] of Object.entries(coords)) {
      const col = `${city} (raw)`;
      // Latest non-empty value.
      let row: Record<string, string> | undefined;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i][col] !== undefined && rows[i][col] !== "") {
          row = rows[i];
          break;
        }
      }
      if (!row) continue;
      const v = Number(row[col]);
      if (!Number.isFinite(v)) continue;
      const smoothed = Number(row[`${city} (smoothed)`]);
      out.push(
        point(c.lon, c.lat, {
          title: withComma(city, ctx.gaz),
          value: v,
          label: `${v.toFixed(1)} / 12`,
          time: row.date,
          extra: { smoothed: Number.isFinite(smoothed) ? Math.round(smoothed * 10) / 10 : null },
        }),
      );
    }
    return compact(out);
  },
});
