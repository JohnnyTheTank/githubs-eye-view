import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "croatia-train-stations",
  name: "Croatian trains per station today",
  repo: "Crynspier/kadvlak",
  category: "transport",
  theme: "transit",
  description: "Passenger trains scheduled to stop at each Croatian railway station today (HŽ timetable).",
  unit: "trains today",
  color: "#5ee0ff",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/schedule.json"));
    if (!Array.isArray(d.trips) || !Array.isArray(d.stops)) throw new Error("schedule.json: unexpected format");
    const now = new Date();
    const date = Number(now.toISOString().slice(0, 10).replaceAll("-", ""));
    // Calendar entry: [first day, last day, weekday bits with Monday as bit 0].
    const bit = 1 << ((now.getUTCDay() + 6) % 7);
    const count = new Map<number, number>();
    for (const t of d.trips) {
      if (!t.c?.some(([from, to, days]: number[]) => date >= from && date <= to && days & bit)) continue;
      for (const stop of t.s) count.set(stop, (count.get(stop) ?? 0) + 1);
    }
    return compact(
      d.stops.map((s: any, i: number) => {
        const n = count.get(i);
        if (!n) return undefined;
        return point(s.lon, s.lat, {
          title: s.name,
          value: n,
          label: `${n} train${n === 1 ? "" : "s"}`,
          time: now.toISOString().slice(0, 10),
        });
      }),
    );
  },
});
