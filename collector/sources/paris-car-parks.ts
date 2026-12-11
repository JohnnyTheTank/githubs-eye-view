import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "paris-car-parks",
  name: "Car parks in Paris and their prices",
  repo: "JonathanBuryC/data_parking_publie",
  category: "transport",
  theme: "transit",
  description: "A public car park in Paris with its number of spaces and what an hour of parking costs.",
  unit: "€ per hour",
  color: "#c3a6ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "parkings.json"));
    return compact(
      (d.parkings as any[]).map((p) => {
        const hour = num(p.tarifs?.["1h"]);
        return point(p.lon, p.lat, {
          title: `Parking ${p.nom}`,
          value: hour,
          label: hour !== undefined ? `€${hour.toFixed(2)} per hour` : undefined,
          time: d.date,
          url: p.url || undefined,
          extra: {
            spaces: num(p.places) ?? null,
            euros_24h: num(p.tarifs?.["24h"]) ?? null,
            height_limit_m: num(p.hauteur) ?? null,
            operator: p.exploitant ?? null,
          },
        });
      }),
    );
  },
});
