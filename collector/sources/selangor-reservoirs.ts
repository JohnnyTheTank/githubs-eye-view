import { defineSource, num } from "../lib/define.ts";
import { latestDaily, RESERVOIR_REPO, reservoirPoints, table } from "./_global-reservoirs.ts";

const DIR = "data/malaysia/luas";

export default defineSource({
  id: "selangor-reservoirs",
  name: "Reservoirs in Selangor",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description: "A dam or barrage watched by the Selangor Water Management Authority (Malaysia) and how full it is.",
  unit: "% of capacity",
  color: "#22c1dd",
  license: "unspecified",
  async collect(ctx) {
    const [meta, latest] = await Promise.all([
      table(ctx, `${DIR}/metadata/malaysia_luas_reservoirs.csv`),
      latestDaily(ctx, `${DIR}/timeseries/daily/malaysia_luas_timeseries`),
    ]);
    return reservoirPoints(meta, latest, (r) => ({
      pct: num(r["STORAGE_PERCENT (percent full, %)"]),
      date: r.date,
      extra: {
        storage_million_m3: num(r["STORAGE (current storage, mcm / 10^6 m^3)"]) ?? null,
        level_m: num(r["WATER_LEVEL (water level, m)"]) ?? null,
      },
    }));
  },
});
