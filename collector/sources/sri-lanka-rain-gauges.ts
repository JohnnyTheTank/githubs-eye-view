import { parseNdjson } from "../lib/csv.ts";
import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "sri-lanka-rain-gauges",
  name: "Rain gauges in Sri Lanka",
  repo: "hhumal/metrological-dept-newsite-observations",
  category: "nature",
  theme: "weather",
  description: "Rain measured over the past 24 hours by an automatic gauge in Sri Lanka's river catchments.",
  unit: "mm in 24 h",
  color: "#6c8cff",
  license: "unspecified",
  async collect(ctx) {
    const now = Date.now();
    let text: string | undefined;
    for (let back = 0; back < 4 && !text; back++) {
      const day = new Date(now - back * 86_400_000).toISOString().slice(0, 10);
      const path = `data/rain-gauge/${day.slice(0, 4)}/${day.slice(5, 7)}/${day}.jsonl`;
      try {
        text = await ctx.text(ctx.raw(this.repo, "main", path));
      } catch (e) {
        if (!String(e).includes("404")) throw e;
      }
    }
    if (!text) throw new Error("no rain gauge file in the past four days");
    // Every line is a full snapshot of all gauges; the last one is the newest.
    const snap = parseNdjson(text).at(-1);
    if (!Array.isArray(snap?.stations)) throw new Error("snapshot has no stations array");
    const cutoff = Date.parse(snap.fetchedAt) - 2 * 86_400_000;
    return compact(
      snap.stations.map((s: any) => {
        const mm = num(s.mm24h);
        if (mm === undefined || !(Date.parse(s.lastRecAt) >= cutoff)) return undefined;
        return point(s.lon, s.lat, {
          title: s.location || s.id,
          value: mm,
          label: `${mm} mm / 24 h`,
          time: s.lastRecAt,
          extra: pick(s, ["district", "river", "currentMm"]),
        });
      }),
    );
  },
});
