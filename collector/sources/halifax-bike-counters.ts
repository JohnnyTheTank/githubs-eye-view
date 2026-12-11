import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "halifax-bike-counters",
  name: "Bike counters in Halifax",
  repo: "danp/hfxdotbike",
  category: "transport",
  theme: "transit",
  description: "A counter in Halifax, Canada, with the number of bikes that passed it on its latest day.",
  unit: "bikes per day",
  color: "#34d399",
  license: "unspecified",
  async collect(ctx) {
    const places = await ctx.json(ctx.raw(this.repo, "main", "static/data/counters.geojson"));
    const cutoff = new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10);
    const counters = await Promise.all(
      (places.features as any[]).map(async (f) => {
        // The page of a counter lies in a folder named after it.
        const name = String(f.properties.name);
        const slug = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const page = await ctx
          .text(ctx.raw(this.repo, "main", `content/bikehfxstats/counters/${slug}/index.md`))
          .catch(() => undefined);
        // The page starts with its data as JSON.
        const end = page?.indexOf("\n}") ?? -1;
        return page && end > 0 ? { place: f, data: JSON.parse(page.slice(0, end + 2)) } : undefined;
      }),
    );
    return compact(
      counters.map((c) => {
        if (!c || !(c.data.last_seen >= cutoff)) return undefined;
        const count = num(c.data.recent_day?.count);
        const [lon, lat] = c.place.geometry.coordinates;
        return point(lon, lat, {
          title: c.data.title,
          value: count,
          label: count !== undefined ? `${count} bikes` : undefined,
          time: c.data.as_of ? `${c.data.as_of}T12:00:00-04:00` : undefined,
          key: c.data.counter_id,
          extra: { location: c.data.location ?? null, bikes_past_7_days: num(c.data.recent_seven_days?.count) ?? null },
        });
      }),
    );
  },
});
