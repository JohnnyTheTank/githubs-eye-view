import { compact, defineSource, num, point } from "../lib/define.ts";
import { latestDaily, RESERVOIR_REPO } from "./_global-reservoirs.ts";
import { CHINA } from "./_reservoir-positions.ts";

export default defineSource({
  id: "china-reservoirs",
  name: "Large reservoirs in China",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description: "A large reservoir in the Chinese Ministry of Water Resources' real-time report and its water level.",
  unit: "water level, m",
  color: "#f97316",
  license:
    "unspecified: data of the Ministry of Water Resources of China (xxfb.mwr.cn), which asserts copyright; the repository's licence register lists it as undeclared",
  async collect(ctx) {
    const rows = await latestDaily(ctx, "data/china/mwr_api/timeseries/daily/china_mwr_api_timeseries");
    const cutoff = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows.map((r) => {
        const pos = CHINA[r.reservoir_id!];
        const level = num(r["库水位 (water level, m)"]);
        // A row whose font-coded text could not be read, or that was not refreshed lately, is dropped.
        if (!pos || level === undefined || r.decode_unresolved_count !== "0") return undefined;
        if ((r.createTime ?? "").slice(0, 10) < cutoff) return undefined;
        return point(pos[0], pos[1], {
          title: r.reservoir_name!,
          value: level,
          label: `${level} m`,
          time: r.report_time ? `${r.report_time.replace(" ", "T")}+08:00` : undefined,
          extra: {
            province: r.admin_unit || null,
            river: r.river || null,
            basin: r.basin || null,
            change_since_yesterday_m: num(r["日变幅 (daily water-level change, m)"]) ?? null,
          },
        });
      }),
    );
  },
});
