import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-disease-above-usual",
  name: "Diseases above their usual level (US)",
  repo: "sethmund/baseline",
  category: "society",
  theme: "health",
  description:
    "How many notifiable infectious diseases are running well above their usual level for the season in a US state.",
  unit: "diseases",
  color: "#d1495b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/processed/baseline.json"));
    if (!d.results || !Array.isArray(d.diseases)) throw new Error("baseline.json: no results");
    if (d.sample) throw new Error("baseline.json holds sample data");
    const day = d.current?.week_ending;
    if (!day || Date.now() - Date.parse(day) > 28 * 86_400_000) throw new Error("NNDSS week is stale");
    const names = new Map<string, string>(d.diseases.map((x: any) => [x.id, x.name]));
    return compact(
      Object.entries<Record<string, any>>(d.results).map(([area, diseases]) => {
        // New York City is reported apart from the rest of its state.
        const place = area === "NYC" ? ctx.gaz.city("New York", "US", "NY") : ctx.gaz.usState(area);
        if (!place) return undefined;
        const above = Object.entries(diseases)
          .filter(([, r]) => r.status === "above")
          .sort(([, a], [, b]) => b.ratio - a.ratio);
        return point(place.lon, place.lat, {
          title: area === "NYC" ? "New York City" : place.name,
          value: above.length,
          label: `${above.length} disease${above.length === 1 ? "" : "s"} above usual`,
          time: day,
          url: "https://data.cdc.gov/Public-Health-Surveillance/NNDSS-Weekly-Data/x9gk-5huc",
          extra: {
            week_ending: day,
            ...Object.fromEntries(
              above.slice(0, 8).map(([id, r]) => [names.get(id) ?? id, `${r.current} cases in 4 weeks`]),
            ),
          },
        });
      }),
    );
  },
});
