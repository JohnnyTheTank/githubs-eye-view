import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Reservoir id (Water Resources Agency) → [lon, lat, English name]. Only the larger, well-known
 * reservoirs; positions are approximate dam sites from general knowledge.
 */
const RESERVOIRS: Record<string, [number, number, string]> = {
  "10201": [121.245, 24.813, "Shimen"],
  "10205": [121.561, 24.904, "Feitsui"],
  "10401": [121.043, 24.737, "Baoshan"],
  "10405": [121.057, 24.724, "Second Baoshan"],
  "10501": [120.922, 24.589, "Yongheshan"],
  "10601": [120.889, 24.586, "Mingde"],
  "20101": [120.779, 24.339, "Liyutan"],
  "20201": [121.161, 24.253, "Deji"],
  "20501": [121.136, 24.027, "Wushe"],
  "20502": [120.915, 23.86, "Sun Moon Lake"],
  "20509": [120.604, 23.677, "Hushan"],
  "30301": [120.511, 23.463, "Renyitan"],
  "30302": [120.485, 23.47, "Lantan"],
  "30401": [120.468, 23.338, "Baihe"],
  "30501": [120.372, 23.202, "Wushantou"],
  "30502": [120.536, 23.251, "Zengwen"],
  "30503": [120.54, 23.087, "Nanhua"],
  "30802": [120.351, 22.802, "Agongdian"],
  "31201": [120.833, 22.151, "Mudan"],
};

export default defineSource({
  id: "taiwan-reservoirs",
  name: "Reservoirs in Taiwan",
  repo: "MouMouHsu/taiwan-reservoirs",
  category: "infrastructure",
  theme: "weather",
  description: "How full a major reservoir in Taiwan is, from the Water Resources Agency's latest reading.",
  unit: "% of capacity",
  color: "#00bbf9",
  license: "unspecified",
  async collect(ctx) {
    const now = new Date();
    const months = [1, 0].map((back) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
      return d.toISOString().slice(0, 7);
    });
    const read = async (kind: string) => {
      const texts = await Promise.all(
        months.map((m) =>
          ctx.text(ctx.raw(this.repo, "main", `data/${kind}/${m}.csv`)).catch((e) => {
            if (String(e).includes("404")) return "";
            throw e;
          }),
        ),
      );
      return texts.flatMap((t) => (t ? parseCsv(t) : []));
    };
    const [realtime, daily] = await Promise.all([read("realtime"), read("daily")]);
    if (!realtime.length) throw new Error("no realtime rows found");
    const capacity = new Map<string, number>();
    for (const r of daily) {
      const c = num(r.capacity);
      if (c) capacity.set(r.reservoir_id, c);
    }
    const latest = new Map<string, Record<string, string>>();
    for (const r of realtime) {
      if (num(r.effective_storage) && (latest.get(r.reservoir_id)?.date ?? "") <= r.date) latest.set(r.reservoir_id, r);
    }
    return compact(
      Object.entries(RESERVOIRS).map(([id, [lon, lat, english]]) => {
        const r = latest.get(id);
        const cap = capacity.get(id);
        if (!r || !cap) return undefined;
        const storage = num(r.effective_storage) as number;
        const pct = Math.min(100, Math.round((storage / cap) * 1000) / 10);
        return point(lon, lat, {
          title: `${english} reservoir (${r.name})`,
          value: pct,
          label: `${pct}% full`,
          time: r.date,
          extra: {
            // The source counts in units of 10 000 m³.
            storage_million_m3: Math.round(storage) / 100,
            capacity_million_m3: Math.round(cap) / 100,
            water_level_m: num(r.water_level_m) ?? null,
            inflow_m3s: num(r.inflow_discharge) ?? null,
            outflow_m3s: num(r.total_outflow) ?? null,
          },
        });
      }),
    );
  },
});
