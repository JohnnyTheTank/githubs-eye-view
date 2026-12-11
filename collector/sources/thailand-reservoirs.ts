import { defineSource, num } from "../lib/define.ts";
import { latestDaily, RESERVOIR_REPO, reservoirPoints, table } from "./_global-reservoirs.ts";

const DIR = "data/thailand/rid";

export default defineSource({
  id: "thailand-reservoirs",
  name: "Reservoirs in Thailand",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description: "A large or medium reservoir of Thailand's Royal Irrigation Department and how full it is.",
  unit: "% of capacity",
  color: "#3fc1ff",
  license: "unspecified",
  async collect(ctx) {
    const [meta, latest] = await Promise.all([
      table(ctx, `${DIR}/metadata/thailand_reservoirs.csv`),
      latestDaily(ctx, `${DIR}/timeseries/daily/thailand_timeseries`),
    ]);
    return reservoirPoints(meta, latest, (r) => ({
      pct: num(r["storage_pct_current (%)"]),
      date: r.date,
      extra: {
        storage_million_m3: num(r["storage_current (million m^3)"]) ?? null,
        a_year_ago_percent: num(r["storage_pct_prev_year_same_day (%)"]) ?? null,
        size: r.source_type || null,
      },
    }));
  },
});
