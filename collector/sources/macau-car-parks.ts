import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "macau-car-parks",
  name: "Free parking in Macau",
  repo: "poepoe33/nexus-data",
  category: "transport",
  theme: "transit",
  description: "Free car spaces in a public car park in Macau, from the transport bureau's live page.",
  unit: "free spaces",
  color: "#7aa2ff",
  license: "unspecified",
  async collect(ctx) {
    const csv = async (path: string) => parseCsv(await ctx.text(ctx.raw(this.repo, "main", path)), ",");
    const [live, coords, parks] = await Promise.all([
      csv("data/latest.csv"),
      csv("data/carpark_coords.csv"),
      csv("data/carparks.csv"),
    ]);
    if (!live.length || !("car" in live[0]) || !("lat" in (coords[0] ?? {}))) throw new Error("unexpected CSV");
    const at = new Map(coords.map((r) => [r.carpark_id, r]));
    const info = new Map(parks.map((r) => [r.carpark_id, r]));
    // Times are Macau local time.
    const iso = (t: string) => `${t.replace(" ", "T")}+08:00`;
    const newest = Math.max(...live.map((r) => Date.parse(iso(r.scraped_at))));
    if (!(Date.now() - newest < 3 * 86_400_000)) throw new Error(`stale: ${live[0].scraped_at}`);
    return compact(
      live.map((r) => {
        const c = at.get(r.carpark_id);
        const free = num(r.car);
        if (!c || free === undefined) return undefined;
        return point(c.lng, c.lat, {
          title: `Car park ${r.name}`,
          value: free,
          label: `${free} free`,
          time: iso(r.updated_at || r.scraped_at),
          url: "https://www.dsat.gov.mo/dsat/carpark_realtime.aspx",
          extra: {
            car_spaces: num(info.get(r.carpark_id)?.total_car) ?? null,
            free_motorcycle: num(r.motor) ?? null,
            free_ev: num(r.ev_car) ?? null,
          },
        });
      }),
    );
  },
});
