import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 180;

export default defineSource({
  id: "submarine-cable-faults",
  name: "Submarine cable faults in the news (180 days)",
  repo: "li-yang23/submarine-cable-monitor",
  category: "infrastructure",
  theme: "internet",
  description:
    "A country that news reports of the past 180 days name as affected by a submarine cable fault or repair, at the country's centre; matched automatically.",
  unit: "news reports",
  color: "#38bdf8",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json<any>(ctx.raw(this.repo, "main", "docs/data/events.json"));
    const events: any[] = Array.isArray(d) ? d : d.events;
    if (!Array.isArray(events)) throw new Error("events.json: no events");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const byCountry = new Map<string, any[]>();
    for (const e of events) {
      if (!(e.occurrence_date >= since)) continue;
      const found = new Set<string>();
      // "affected_area" is free text: "Vietnam's international traffic", "Philippines, Singapore", "nationwide".
      for (const part of String(e.affected_area ?? "").split(/,|\/| and | to |\(/)) {
        const c = ctx.gaz.country(part.replace(/['’]s\b.*$/, "").trim());
        if (c) found.add(c.iso2);
      }
      for (const cc of found) byCountry.set(cc, [...(byCountry.get(cc) ?? []), e]);
    }
    return compact(
      [...byCountry].map(([cc, list]) => {
        const c = ctx.gaz.country(cc);
        if (!c) return undefined;
        list.sort((a, b) => b.occurrence_date.localeCompare(a.occurrence_date));
        const cables = [...new Set(list.map((e) => e.cable_name).filter(Boolean))];
        return point(c.lon, c.lat, {
          title: `Cable fault reports: ${c.name}`,
          value: list.length,
          label: `${list.length} report${list.length === 1 ? "" : "s"}`,
          time: list[0].occurrence_date,
          url: list[0].url,
          key: cc,
          extra: { cables: cables.slice(0, 6).join(", ") || null, latest_headline: list[0].title ?? null },
        });
      }),
    );
  },
});
