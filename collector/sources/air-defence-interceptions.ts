import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 14;

/** Defenders that are not a country name; "unstated" and unspecified groups of states have no place. */
const COUNTRY: Record<string, string> = {
  "Saudi-led coalition": "Saudi Arabia",
  "Yemeni Armed Forces": "Yemen",
  Houthis: "Yemen",
};

export default defineSource({
  id: "air-defence-interceptions",
  name: "Reported air-defence interceptions (14 days)",
  repo: "DarthPotato/missile-tracker",
  category: "society",
  theme: "security",
  description:
    "A country whose air defences were reported to have engaged drones or missiles in the past 14 days, at the country's centre; official claims and news reports, not verified.",
  unit: "days with reports",
  color: "#ffb03a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ events: any[] }>(ctx.raw(this.repo, "main", "data/live/events.json"));
    if (!Array.isArray(d.events)) throw new Error("events.json: no events array");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const byCountry = new Map<string, any[]>();
    for (const e of d.events) {
      if (!(e.date >= since)) continue;
      const name = COUNTRY[e.defender] ?? e.defender;
      byCountry.set(name, [...(byCountry.get(name) ?? []), e]);
    }
    return compact(
      [...byCountry].map(([name, events]) => {
        const c = ctx.gaz.country(name);
        if (!c) return undefined;
        events.sort((a, b) => b.date.localeCompare(a.date));
        const threats = [...new Set(events.map((e) => e.threat).filter(Boolean))];
        const source = events[0].sources?.[0];
        // Several sources report the same night, so the highest figure per entry is taken, not their sum.
        const intercepted = events.reduce(
          (a, e) => a + Math.max(0, ...(e.sources ?? []).map((s: any) => Number(s.intercepted) || 0)),
          0,
        );
        return point(c.lon, c.lat, {
          title: `Air defence: ${c.name}`,
          value: new Set(events.map((e) => e.date)).size,
          label: intercepted ? `${intercepted} reported intercepted` : "interceptions reported",
          time: events[0].date,
          url: source?.url,
          key: c.name,
          extra: { threats: threats.join(", "), latest_source: source?.name ?? null, status: "reported" },
        });
      }),
    );
  },
});
