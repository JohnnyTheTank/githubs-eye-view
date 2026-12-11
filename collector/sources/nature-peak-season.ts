import { compact, defineSource, num, point } from "../lib/define.ts";

const STAGE_VALUE: Record<string, number> = { peak: 3, turning: 2, green: 1, past_peak: 1 };

export default defineSource({
  id: "nature-peak-season",
  name: "Nature at its peak (iNaturalist)",
  repo: "klee1611/peak-season",
  category: "nature",
  theme: "environment",
  description: "A spot where recent iNaturalist photos show autumn maples or cherry blossoms turning or at their peak.",
  unit: "recent reports",
  color: "#ff5fa2",
  license: "MIT",
  async collect(ctx) {
    const idx = await ctx.json(ctx.raw(this.repo, "main", "site/data/index.json"));
    const shards = Object.keys(idx?.shards ?? {});
    if (shards.length === 0) throw new Error("index.json lists no shards");
    const out = [];
    // Shards are small; fetch a few at a time.
    for (let i = 0; i < shards.length; i += 8) {
      const batch = await Promise.all(
        shards.slice(i, i + 8).map((g) => ctx.json(ctx.raw(this.repo, "main", `site/data/shards/${g}.json`))),
      );
      for (const shard of batch) {
        for (const [target, spots] of Object.entries<any[]>(shard?.targets ?? {})) {
          for (const s of spots) {
            // The stage of a spot is "not_enough_reports" until several photos agree; use the latest photo's stage then.
            const photoStage = s.evidence?.[0]?.stage;
            const stage = s.stage && s.stage !== "not_enough_reports" ? s.stage : photoStage;
            const reports = num(s.report_count) ?? 1;
            out.push(
              point(s.lng, s.lat, {
                title: s.name || `${target} spot`,
                value: reports,
                label: `${target}: ${String(stage ?? "reported").replace(/_/g, " ")}`,
                time: s.latest_report_at,
                url: s.evidence?.[0]?.link,
                extra: {
                  target,
                  stage: stage ?? null,
                  stage_score: STAGE_VALUE[stage] ?? null,
                  reports,
                  famous_spot: !!s.is_famous_spot,
                },
              }),
            );
          }
        }
      }
    }
    return compact(out);
  },
});
