import { compact, defineSource, point } from "../lib/define.ts";

/** Places with fewer events in the week are mostly passing mentions. */
const MIN_EVENTS = 5;

export default defineSource({
  id: "gdelt-protest-hotspots",
  name: "Protest hotspots in world news (GDELT, 7 days)",
  repo: "diego101sl-ai/observatorio-protestas-sociales",
  category: "society",
  theme: "security",
  description:
    "A place where GDELT coded at least five protest events from world news in the past 7 days; coded by machine, so some are mere mentions.",
  unit: "events in 7 days",
  color: "#e879f9",
  license: "unspecified (repository); events from the GDELT Project",
  async collect(ctx) {
    const d = await ctx.json<{ locations: any[] }>(ctx.raw(this.repo, "main", "data/protests.json"));
    if (!Array.isArray(d.locations)) throw new Error("protests.json: no locations");
    return compact(
      d.locations.map((l) => {
        const days = Object.entries(l.days ?? {}).sort(([a], [b]) => a.localeCompare(b)) as [string, number[]][];
        const events = days.reduce((a, [, v]) => a + v[0], 0);
        const last = days.at(-1)?.[0];
        if (events < MIN_EVENTS || !last) return undefined;
        return point(l.lon, l.lat, {
          title: [...new Set(String(l.name).split(", "))].join(", "),
          value: events,
          label: `${events} events in 7 days`,
          time: `${last.slice(0, 4)}-${last.slice(4, 6)}-${last.slice(6, 8)}`,
          url: l.url || undefined,
          key: `${l.lat},${l.lon}`,
          extra: { news_articles: days.reduce((a, [, v]) => a + (v[1] ?? 0), 0) },
        });
      }),
    );
  },
});
