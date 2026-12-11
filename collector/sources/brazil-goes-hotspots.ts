import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "brazil-goes-hotspots",
  name: "Fire hotspots over Brazil (INPE, GOES-19)",
  repo: "marcocpv/dados-queimadas",
  category: "nature",
  theme: "hazards",
  description:
    "A spot where the geostationary GOES-19 satellite detected fire during the past day, from Brazil's space research institute INPE.",
  unit: "detections",
  color: "#ff5400",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "queimada/ultimas_10h.csv")), ",");
    if (rows.length === 0 || !("data" in rows[0])) throw new Error("unexpected CSV header");
    // Timestamps are UTC without a zone. The file reaches back further than its name says.
    const ms = (s: string) => Date.parse(`${s.replace(" ", "T")}Z`);
    const newest = rows.reduce((m, r) => Math.max(m, ms(r.data) || 0), 0);
    if (newest < Date.now() - 3 * 86_400_000) return [];
    const spots = new Map<string, { lat: string; lon: string; count: number; last: number }>();
    for (const r of rows) {
      const t = ms(r.data);
      if (!(t > newest - 86_400_000)) continue;
      const key = `${r.lat},${r.lon}`;
      const s = spots.get(key) ?? { lat: r.lat, lon: r.lon, count: 0, last: 0 };
      s.count++;
      s.last = Math.max(s.last, t);
      spots.set(key, s);
    }
    return compact(
      [...spots].map(([key, s]) =>
        point(s.lon, s.lat, {
          title: "Fire hotspot",
          value: s.count,
          label: `seen ${s.count}×`,
          time: new Date(s.last).toISOString(),
          key,
          extra: { satellite: "GOES-19" },
        }),
      ),
    );
  },
});
