import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-rtk-gps-reliability",
  name: "US precision GPS reliability",
  repo: "acpatrick/heliograph",
  category: "infrastructure",
  theme: "space",
  description: "How often centimetre-grade GPS (RTK) held its fix over the last day between two NOAA stations.",
  unit: "% of time good",
  color: "#c77dff",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/rtk_now_history.csv"));
    const rows = parseCsv(tailCsv(text, 2000), ",");
    if (!rows[0] || !("pair" in rows[0]) || !("good" in rows[0]))
      throw new Error("rtk_now_history.csv: columns changed");
    const newest = rows
      .map((r) => r.day!)
      .sort()
      .at(-1)!;
    const since = new Date(Date.parse(newest) - 86_400_000).toISOString().slice(0, 10);
    const pairs = new Map<string, { lat: string; lon: string; sum: number; n: number }>();
    for (const r of rows) {
      const good = num(r.good);
      if (good === undefined || r.day! < since) continue;
      const p = pairs.get(r.pair!) ?? { lat: r.lat!, lon: r.lon!, sum: 0, n: 0 };
      p.sum += good;
      p.n += 1;
      pairs.set(r.pair!, p);
    }
    return compact(
      [...pairs].map(([pair, p]) => {
        const share = Math.round((p.sum / p.n) * 100);
        return point(p.lon, p.lat, {
          title: `GPS station pair ${pair.toUpperCase()}`,
          value: share,
          label: `${share} % good`,
          time: newest,
          url: "https://acpatrick.github.io/heliograph/",
          extra: { hours_checked: p.n },
        });
      }),
    );
  },
});
