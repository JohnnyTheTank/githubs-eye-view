import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 30;
const SCORES: Record<string, number> = { とても満足: 5, 満足: 4, どちらでもない: 3, 不満: 2, とても不満: 1 };

export default defineSource({
  id: "fukui-visitor-survey",
  name: "Visitor survey in Fukui (Japan)",
  repo: "code4fukui/fukui-kanko-survey",
  category: "society",
  theme: "culture",
  description:
    "Tourism survey answers collected about a sightseeing area of Fukui prefecture in the past 30 days, with the average satisfaction.",
  unit: "answers in 30 days",
  color: "#a9e34b",
  license: "unspecified",
  async collect(ctx) {
    const now = new Date();
    const months = [1, 0].map((back) =>
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1)).toISOString().slice(0, 7).replace("-", ""),
    );
    const files = await Promise.all(
      months.map(async (month) => {
        try {
          return await ctx.text(ctx.raw(this.repo, "master", `monthly/${month}.csv`));
        } catch (e) {
          // The file of a new month appears with its first answer.
          if ((e as { status?: number }).status === 404) return "";
          throw e;
        }
      }),
    );

    // One row per respondent: only the area, the date and the satisfaction answer are read.
    const since = Date.now() - WINDOW_DAYS * 86_400_000;
    const stats = new Map<string, { answers: number; scored: number; sum: number; latest: string }>();
    for (const text of files) {
      if (!text) continue;
      for (const r of parseCsv(text, ",")) {
        const area = r.回答エリア;
        const day = (r.回答日時 ?? "").slice(0, 10);
        if (!area || !(Date.parse(day) >= since)) continue;
        const s = stats.get(area) ?? { answers: 0, scored: 0, sum: 0, latest: "" };
        s.answers++;
        const score = SCORES[r.満足度];
        if (score) {
          s.scored++;
          s.sum += score;
        }
        if (day > s.latest) s.latest = day;
        stats.set(area, s);
      }
    }
    if (!stats.size) throw new Error("no survey answers in the past 30 days");

    const areas = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "area.csv")), ",");
    return compact(
      areas.map((a) => {
        const s = stats.get(a.エリア名);
        if (!s) return undefined;
        stats.delete(a.エリア名);
        const satisfaction = s.scored ? Math.round((s.sum / s.scored) * 10) / 10 : null;
        return point(num(a.経度), num(a.緯度), {
          title: a.エリア名,
          value: s.answers,
          label: satisfaction ? `${satisfaction} / 5` : `${s.answers} answers`,
          time: `${s.latest}T00:00:00+09:00`,
          extra: { answers: s.answers, average_satisfaction_of_5: satisfaction, city: a.市町名 },
        });
      }),
    );
  },
});
