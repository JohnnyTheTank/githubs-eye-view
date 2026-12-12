import { compact, defineSource, point } from "../lib/define.ts";

const LIMIT = 3000;

export default defineSource({
  id: "germany-station-delays",
  name: "Train delays by German station",
  repo: "samarthum/db-delay-leaderboard",
  category: "transport",
  theme: "transit",
  description: `Average arrival delay at each German railway station over the past twelve months (busiest ${LIMIT}).`,
  unit: "minutes late on average",
  color: "#ff2d95",
  license:
    "CC BY 4.0, source: Deutsche Bahn via piebro/deutsche-bahn-data; station coordinates Trainline (ODbL); code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/stations.json"));
    if (!Array.isArray(d.stations)) throw new Error("stations.json: no stations array");
    const busiest = [...d.stations].sort((a: any, b: any) => b.n - a.n).slice(0, LIMIT);
    return compact(
      busiest.map((s: any) =>
        point(s.lon, s.lat, {
          title: s.name,
          value: s.avg,
          label: `${s.avg} min`,
          time: d.generatedAt,
          extra: { train_arrivals: s.n },
        }),
      ),
    );
  },
});
