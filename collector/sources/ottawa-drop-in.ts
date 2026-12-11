import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "ottawa-drop-in",
  name: "Drop-in sports and swimming, Ottawa",
  repo: "ottrec/data",
  category: "society",
  theme: "culture",
  description: "A city recreation centre, pool or rink in Ottawa and how many drop-in sessions it offers in a week.",
  unit: "sessions per week",
  color: "#00bbf9",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "v1", "data.json"));
    if (!Array.isArray(d?.facilities) || d.facilities.length < 50) throw new Error("data.json: unexpected shape");
    // Schedules say which part of the year they cover as month, day and one more digit: 9020 is 2 September.
    const now = new Date();
    const today = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
    const current = (s: any) => {
      const from = typeof s._from === "number" && s._from > 0 ? Math.floor(s._from / 10) : undefined;
      const to = typeof s._to === "number" && s._to > 0 ? Math.floor(s._to / 10) : undefined;
      if (from === undefined || to === undefined) return from === undefined || today >= from;
      return from <= to ? today >= from && today <= to : today >= from || today <= to;
    };
    const features = compact(
      (d.facilities as any[]).map((f) => {
        let sessions = 0;
        const kinds = new Set<string>();
        for (const group of f.scheduleGroups ?? []) {
          for (const schedule of group.schedules ?? []) {
            if (!current(schedule)) continue;
            for (const activity of schedule.activities ?? []) {
              const n = (activity.days ?? []).reduce((sum: number, day: any) => sum + (day.times?.length ?? 0), 0);
              if (n > 0 && group._title) kinds.add(String(group._title).toLowerCase());
              sessions += n;
            }
          }
        }
        if (sessions === 0) return undefined;
        return point(f._lnglat?.lng, f._lnglat?.lat, {
          title: f.name,
          value: sessions,
          label: `${sessions} sessions a week`,
          time: f.source?._date,
          url: f.source?.url,
          extra: { offers: [...kinds].slice(0, 6).join(", ") },
        });
      }),
    );
    if (features.length < 20) throw new Error("data.json: hardly any facilities with a current schedule");
    return features;
  },
});
