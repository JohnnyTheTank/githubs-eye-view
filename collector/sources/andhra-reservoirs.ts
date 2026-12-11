import { defineSource, num } from "../lib/define.ts";
import { latestDaily, RESERVOIR_REPO, reservoirPoints, table } from "./_global-reservoirs.ts";

const DIR = "data/india/apwrims";

export default defineSource({
  id: "andhra-reservoirs",
  name: "Reservoirs in Andhra Pradesh",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description:
    "A reservoir or river weir in the water information system of Andhra Pradesh (India) and how full it is.",
  unit: "% of capacity",
  color: "#59a5ff",
  license: "unspecified",
  async collect(ctx) {
    const [meta, latest] = await Promise.all([
      table(ctx, `${DIR}/metadata/india_apwrims_reservoirs.csv`),
      latestDaily(ctx, `${DIR}/timeseries/daily/india_apwrims_timeseries`),
    ]);
    return reservoirPoints(meta, latest, (r) => ({
      pct: num(r["storage_pct (% of design capacity)"]),
      date: r.date,
      extra: {
        live_storage_tmc: num(r["storage (live storage, TMC)"]) ?? null,
        level_m: num(r["level (water level, m)"]) ?? null,
        inflow_cusec: num(r["inflow (cusec)"]) ?? null,
        outflow_cusec: num(r["outflow (cusec)"]) ?? null,
      },
    }));
  },
});
