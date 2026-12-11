import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "rennes-car-parks",
  name: "Free parking spaces in Rennes",
  repo: "Anneesther1234/parking_data_rennes",
  category: "transport",
  theme: "transit",
  description: "Free spaces in a public car park in Rennes at the latest reading.",
  unit: "free spaces",
  color: "#58c4ff",
  license: "unspecified",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "data/parkings.csv"));
    const rows = parseCsv(tailCsv(csv, 400), ",");
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) if (!latest.has(r.id) || r.collected_at > latest.get(r.id)!.collected_at) latest.set(r.id, r);
    return compact(
      [...latest.values()].map((r) => {
        const free = num(r.free);
        const max = num(r.max);
        const open = r.status === "OUVERT";
        if (free === undefined || free < 0) return undefined;
        return point(r["geo.lon"], r["geo.lat"], {
          title: `Car park ${r.key}`,
          value: free,
          label: open ? `${free} free` : "closed",
          time: r.collected_at,
          extra: { city: "Rennes", capacity: max ?? null, open, euros_per_hour: num(r.tarif_1h) ?? null },
        });
      }),
    );
  },
});
