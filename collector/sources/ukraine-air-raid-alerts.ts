import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

/**
 * Oblast centres [lon, lat]: the regional capitals (well-known city coordinates). For oblasts whose capital is
 * occupied, the Ukrainian-controlled administrative centre is used (Donetska → Kramatorsk, Luhanska → Sievierodonetsk).
 * Kyivska oblast is set south-west of the capital so it does not cover the Kyiv City dot.
 */
const OBLASTS: Record<string, [number, number]> = {
  "Vinnytska oblast": [28.4682, 49.2331],
  "Volynska oblast": [25.3254, 50.7472],
  "Dnipropetrovska oblast": [35.0462, 48.4647],
  "Donetska oblast": [37.5844, 48.7389],
  "Zhytomyrska oblast": [28.6587, 50.2547],
  "Zakarpatska oblast": [22.2879, 48.6208],
  "Zaporizka oblast": [35.1396, 47.8388],
  "Ivano-Frankivska oblast": [24.7111, 48.9226],
  "Kyivska oblast": [30.1, 50.1],
  "Kyiv City": [30.5234, 50.4501],
  "Kirovohradska oblast": [32.2623, 48.5079],
  "Luhanska oblast": [38.4917, 48.9483],
  "Lvivska oblast": [24.0297, 49.8397],
  "Mykolaivska oblast": [31.9946, 46.975],
  "Odeska oblast": [30.7233, 46.4825],
  "Poltavska oblast": [34.5514, 49.5883],
  "Rivnenska oblast": [26.2516, 50.6199],
  "Sumska oblast": [34.7981, 50.9077],
  "Ternopilska oblast": [25.5948, 49.5535],
  "Kharkivska oblast": [36.2304, 49.9935],
  "Khersonska oblast": [32.6169, 46.6354],
  "Khmelnytska oblast": [26.9871, 49.4229],
  "Cherkaska oblast": [32.0598, 49.4444],
  "Chernivetska oblast": [25.9403, 48.2915],
  "Chernihivska oblast": [31.2893, 51.4982],
  "Autonomous Republic of Crimea": [34.1024, 44.9521],
  "Sevastopol City": [33.5254, 44.6167],
};

const DAYS = 7;

export default defineSource({
  id: "ukraine-air-raid-alerts",
  name: "Ukraine air-raid alerts (7 days)",
  repo: "Vadimkin/ukrainian-air-raid-sirens-dataset",
  category: "society",
  theme: "security",
  description:
    "Number of official air-raid alerts in a Ukrainian oblast (any level: oblast, raion or hromada) in the past 7 days.",
  unit: "alerts in 7 days",
  color: "#ff3b5c",
  license: "MIT; publications are asked to link to the repository",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "datasets/official_data_en.csv"), {
      maxBytes: 60_000_000,
    });
    // The file is appended chronologically; the last 20 000 rows cover several weeks.
    const rows = parseCsv(tailCsv(text, 20_000));
    if (!rows.length || !("started_at" in rows[0]) || !("oblast" in rows[0])) {
      throw new Error("official_data_en.csv: unexpected columns");
    }
    const since = Date.now() - DAYS * 86_400_000;
    const agg = new Map<string, { alerts: number; hours: number; oblastWide: number; last: number }>();
    for (const r of rows) {
      const start = Date.parse(r.started_at.replace(" ", "T"));
      if (!Number.isFinite(start) || start < since) continue;
      const end = Date.parse((r.finished_at || "").replace(" ", "T"));
      const a = agg.get(r.oblast) ?? { alerts: 0, hours: 0, oblastWide: 0, last: 0 };
      a.alerts++;
      if (r.level === "oblast") a.oblastWide++;
      if (Number.isFinite(end) && end > start) a.hours += (end - start) / 3_600_000;
      a.last = Math.max(a.last, start);
      agg.set(r.oblast, a);
    }
    return compact(
      [...agg].map(([oblast, a]) => {
        const c = OBLASTS[oblast];
        if (!c) return undefined;
        return point(c[0], c[1], {
          title: oblast,
          value: a.alerts,
          label: `${a.alerts} alerts`,
          time: new Date(a.last).toISOString(),
          extra: {
            oblast_wide_alerts: a.oblastWide,
            district_alert_hours: Math.round(a.hours * 10) / 10,
          },
        });
      }),
    );
  },
});
