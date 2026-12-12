import { compact, defineSource, point } from "../lib/define.ts";

const KIND: Record<string, string> = {
  closure: "Airport closure",
  ground_delay: "Ground delay programme",
  ground_stop: "Ground stop",
  departure_delay: "Departure delays",
  arrival_delay: "Arrival delays",
  airspace_flow: "Airspace flow programme",
};

export default defineSource({
  id: "faa-airport-delays",
  name: "US airports delayed or closed now",
  repo: "metacog-osint/cordon",
  category: "transport",
  theme: "flights",
  description: "A US airport that the FAA currently lists with a ground stop, delay programme or closure.",
  unit: "min average delay",
  color: "#ffd23f",
  license: "US Government work (public domain), source: Federal Aviation Administration (FAA); code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/faa_nas.json"));
    if (!Array.isArray(d.programs)) throw new Error("faa_nas.json: no programs");
    return compact(
      d.programs.map((p: any) => {
        const known = d.airports?.[p.airport];
        const ap = ctx.gaz.airport(p.airport);
        const lon = known?.[0] ?? ap?.lon;
        const lat = known?.[1] ?? ap?.lat;
        const kind = KIND[p.kind] ?? String(p.kind).replace(/_/g, " ");
        return point(lon, lat, {
          title: `${p.airport_name ?? ap?.name ?? p.airport}: ${kind.toLowerCase()}`,
          value: p.avg_delay_min ?? p.max_delay_min,
          label: p.avg_delay_min ? `${Math.round(p.avg_delay_min)} min average delay` : kind,
          time: p.start,
          url: p.advisory_url ?? "https://nasstatus.faa.gov/",
          extra: {
            airport: p.airport,
            kind,
            reason: p.reason ?? null,
            max_delay_min: p.max_delay_min ?? null,
            until: p.end ?? null,
          },
        });
      }),
    );
  },
});
