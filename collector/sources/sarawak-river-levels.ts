import { compact, defineSource, num, point } from "../lib/define.ts";
import { latestDaily, RESERVOIR_REPO, table } from "./_global-reservoirs.ts";

const DIR = "data/malaysia/sarawak_rivers";

export default defineSource({
  id: "sarawak-river-levels",
  name: "River levels in Sarawak",
  repo: RESERVOIR_REPO,
  category: "nature",
  theme: "weather",
  description: "A river gauge of Sarawak's drainage department (Malaysian Borneo) with its latest water level.",
  unit: "m above sea level",
  color: "#14d9c4",
  license: "unspecified",
  async collect(ctx) {
    const [meta, latest] = await Promise.all([
      table(ctx, `${DIR}/metadata/malaysia_sarawak_rivers_stations.csv`),
      latestDaily(ctx, `${DIR}/timeseries/daily/malaysia_sarawak_rivers_timeseries`),
    ]);
    const byId = new Map(latest.map((r) => [r.station_id, r]));
    return compact(
      meta.map((m) => {
        const r = byId.get(m.station_id);
        const level = num(r?.["water_level (m)"]);
        // -9999 and the like mark a broken sensor.
        if (!r || level === undefined || level < -10 || level > 2000) return undefined;
        return point(num(m.lon), num(m.lat), {
          title: m.station_name!,
          value: level,
          label: `${level} m${r.wl_status ? ` — ${r.wl_status.toLowerCase()}` : ""}`,
          time: r.date,
          extra: {
            river_basin: m.river_basin || null,
            alert_level_m: num(m["alert_level (m)"]) ?? null,
            danger_level_m: num(m["danger_level (m)"]) ?? null,
            rain_today_mm: num(r["daily_rainfall (mm)"]) ?? null,
          },
        });
      }),
    );
  },
});
