import { defineSource, num } from "../lib/define.ts";
import { RESERVOIR_REPO, reservoirPoints, table } from "./_global-reservoirs.ts";

const DIR = "data/turkey/izsu";

export default defineSource({
  id: "izmir-reservoirs",
  name: "Reservoirs of İzmir",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description: "A drinking-water reservoir of İzmir (Türkiye) and how much of its usable volume is filled.",
  unit: "% of capacity",
  color: "#38b6ff",
  license: "unspecified",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const [meta, rows] = await Promise.all([
      table(ctx, `${DIR}/metadata/turkey_izsu_reservoirs.csv`),
      // The new year's file may not exist yet in early January.
      table(ctx, `${DIR}/timeseries/turkey_izsu_${year}.csv`).catch(() =>
        table(ctx, `${DIR}/timeseries/turkey_izsu_${year - 1}.csv`),
      ),
    ]);
    const cutoff = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
    const latest = rows.filter((r) => r.date! >= cutoff).sort((a, b) => a.date!.localeCompare(b.date!));
    return reservoirPoints(meta, latest, (r) => ({
      pct: num(r.occupancyRate),
      date: r.date,
      extra: {
        water_m3: num(r.waterStatus) ?? null,
        level_m: num(r.waterLevel) ?? null,
      },
    }));
  },
});
