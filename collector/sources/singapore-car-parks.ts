import { compact, defineSource, point } from "../lib/define.ts";
import { latestState } from "./_daily-ndjson.ts";

export default defineSource({
  id: "singapore-car-parks",
  name: "Singapore car park spaces",
  repo: "vincentwesley/sg-time-machine",
  category: "transport",
  theme: "transit",
  description: "Free car lots right now in each public housing (HDB) car park in Singapore.",
  unit: "free lots",
  color: "#4dffd2",
  license:
    "Singapore Open Data Licence v1.0, contains information from Carpark Availability, Housing & Development Board; code MIT",
  async collect(ctx) {
    const { time, state } = await latestState<[number, number]>(ctx, this.repo, "carpark");
    const ref = await ctx.json<Record<string, [number, number, string]>>(
      ctx.raw(this.repo, "main", "data/ref/hdb-carparks.json"),
    );
    return compact(
      [...state].map(([id, [free, total]]) => {
        const r = ref[id];
        if (!r || !total || free < 0) return undefined;
        return point(r[0], r[1], {
          title: `HDB car park ${id}`,
          value: free,
          label: `${free} of ${total} lots free`,
          time,
          extra: { total_lots: total, share_free_percent: Math.round((100 * free) / total), address: r[2] },
        });
      }),
    );
  },
});
