import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 14;
const KINDS: Record<string, string> = {
  Blocco: "blockades",
  Corteo: "marches",
  Manifestazione: "demonstrations",
  Occupazione: "occupations",
  Sciopero: "strikes",
};

export default defineSource({
  id: "italy-protests",
  name: "Protests and strikes in Italy (14 days)",
  repo: "marcofonico/proteste-italia",
  category: "society",
  theme: "security",
  description:
    "An Italian city where news reported protests, marches, occupations, blockades or strikes in the past 14 days.",
  unit: "reports in 14 days",
  color: "#fb7ac0",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ events: any[] }>(ctx.raw(this.repo, "main", "docs/data.json"));
    if (!Array.isArray(d.events)) throw new Error("data.json: no events");
    const today = new Date().toISOString().slice(0, 10);
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const cities = new Map<string, any[]>();
    for (const e of d.events) {
      // Planned strikes carry a future date.
      if (!(e.d >= since && e.d <= today) || !e.l) continue;
      cities.set(e.l, [...(cities.get(e.l) ?? []), e]);
    }
    return compact(
      [...cities].map(([name, events]) => {
        // The field also holds regions, foreign towns and now and then a person's name: only Italian cities pass.
        const c = ctx.gaz.city(name, "IT");
        if (!c) return undefined;
        events.sort((a, b) => b.d.localeCompare(a.d));
        const kinds = new Map<string, number>();
        for (const e of events) {
          const k = KINDS[e.t];
          if (k) kinds.set(k, (kinds.get(k) ?? 0) + 1);
        }
        return point(c.lon, c.lat, {
          title: c.name,
          value: events.length,
          label: `${events.length} in ${DAYS} days`,
          time: events[0].d,
          url: events[0].news?.[0]?.u,
          key: name,
          extra: {
            kinds: [...kinds].map(([k, n]) => `${k} ${n}`).join(", "),
            topics: [...new Set(events.map((e) => e.h).filter(Boolean))].slice(0, 4).join(", "),
          },
        });
      }),
    );
  },
});
