import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "netherlands-inaccessible-bus-stops",
  name: "Dutch bus stops without wheelchair access",
  repo: "albertsikkema/niet-toegankelijke-bushaltes",
  category: "transport",
  theme: "transit",
  description: "Share of a Dutch municipality's bus stops that a wheelchair user cannot use, placed among those stops.",
  unit: "% of stops not accessible",
  color: "#ff8a5c",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/data/bus-stops.json"), { timeoutMs: 120_000 });
    // The file also lists each authority's mail address and phone number: not taken over.
    return compact(
      Object.values<any>(d.authorities).map((a) => {
        if (a.type !== "gemeente" || !a.stops?.length) return undefined;
        const stops = (a.stops as any[]).filter((s) => s.lat && s.lon);
        const total = a.totalBusQuays;
        if (!stops.length || !total) return undefined;
        const bad = stops.filter((s) => s.wheelchairAccessible === false).length;
        const mean = (k: "lat" | "lon") => stops.reduce((sum, s) => sum + s[k], 0) / stops.length;
        const share = Math.round((100 * bad) / total);
        return point(mean("lon"), mean("lat"), {
          title: a.name,
          value: share,
          label: `${share}% of stops`,
          time: d.generated,
          extra: { bus_stops: total, not_wheelchair_accessible: bad },
        });
      }),
    );
  },
});
