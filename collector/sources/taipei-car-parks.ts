import { compact, defineSource, num, point } from "../lib/define.ts";

interface Lot {
  city: string;
  name: string;
  lat: number;
  lng: number;
  total: number | null;
  available: number | null;
}

export default defineSource({
  id: "taipei-car-parks",
  name: "Free parking in Taipei and New Taipei",
  repo: "peterhupc/oc_maps",
  category: "transport",
  theme: "transit",
  description: "Free car spaces in an off-street car park in Taipei or New Taipei, as of the latest snapshot.",
  unit: "free spaces",
  color: "#6ab7ff",
  license: "unspecified",
  async collect(ctx) {
    // City government open data of Taipei, New Taipei and Taoyuan (Taiwan Open Government Data License).
    const d = await ctx.json<{ updatedAt: string; lots: Lot[] }>(
      ctx.raw(this.repo, "master", "parking/public/data/availability.json"),
    );
    if (!Array.isArray(d.lots)) throw new Error("availability.json: no lots");
    if (!(Date.now() - Date.parse(d.updatedAt) < 3 * 86_400_000)) throw new Error("availability.json is stale");
    return compact(
      d.lots.map((l) => {
        const free = num(l.available);
        if (free === undefined || free < 0) return undefined;
        // A few records carry broken coordinates; keep northern Taiwan only.
        if (!(l.lng > 120.9 && l.lng < 122.1 && l.lat > 24.4 && l.lat < 25.4)) return undefined;
        const total = num(l.total);
        return point(l.lng, l.lat, {
          title: l.name,
          value: free,
          label: total && total >= free ? `${free} of ${total} free` : `${free} free`,
          time: d.updatedAt,
          extra: { city: l.city, capacity: total ?? null },
        });
      }),
    );
  },
});
