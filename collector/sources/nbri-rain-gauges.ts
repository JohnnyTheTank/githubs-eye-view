import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

// Every gauge has its own ever-growing CSV; only the last rows are downloaded with a range request.
const TAIL_BYTES = 700;
const PARALLEL = 16;

export default defineSource({
  id: "nbri-rain-gauges",
  name: "Landslide rain gauges in Sri Lanka",
  repo: "hhumal/NBRI_realTimeRainfallData",
  category: "nature",
  theme: "weather",
  description:
    "Rain measured over the past 24 hours by a landslide early-warning gauge of Sri Lanka's building research institute (NBRI).",
  unit: "mm in 24 h",
  color: "#8b7bff",
  license: "unspecified",
  async collect(ctx) {
    const stations = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "stations.csv")));
    if (!stations.length || !("file" in stations[0])) throw new Error("stations.csv: unexpected header");
    const sizes = new Map((await ctx.listDir(this.repo, "main", "data")).map((f) => [f.name, f.size]));
    const cutoff = Date.now() - 2 * 86_400_000;
    const read = async (s: Record<string, string>) => {
      const size = sizes.get(s.file);
      if (!size) return undefined;
      const text = await ctx.text(ctx.raw(this.repo, "main", `data/${s.file}`), {
        // A compressed answer cannot be cut at a byte offset.
        headers: { range: `bytes=${Math.max(0, size - TAIL_BYTES)}-`, "accept-encoding": "identity" },
      });
      // Columns: date_time_local,fetched_at_utc,curr_mm,1h_mm,24h_mm,48h_mm,72h_mm,…
      const row = text.trimEnd().split("\n").at(-1)?.split(",") ?? [];
      const mm = num(row[4]);
      const time = Date.parse(`${row[0]?.replace(" ", "T")}+05:30`);
      if (mm === undefined || mm < 0 || mm > 1000 || !(time >= cutoff)) return undefined;
      return point(s.lng, s.lat, {
        title: s.location || s.id,
        value: mm,
        label: `${mm} mm / 24 h`,
        time: new Date(time).toISOString(),
        extra: { district: s.district_en || null, rain_72h_mm: num(row[6]) ?? null },
      });
    };
    const out = [];
    for (let i = 0; i < stations.length; i += PARALLEL) {
      out.push(...(await Promise.all(stations.slice(i, i + PARALLEL).map(read))));
    }
    const features = compact(out);
    if (features.length < 50) throw new Error(`only ${features.length} gauges with a recent reading`);
    return features;
  },
});
