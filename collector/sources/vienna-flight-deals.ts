import { compact, defineSource, num, point } from "../lib/define.ts";

interface FlightDeal {
  city?: string;
  country?: string;
  origin?: string;
  dest?: string;
  price?: number;
  avg?: number;
  airline?: string;
  departure_at?: string;
  return_at?: string;
  transfers?: number;
  is_deal?: boolean;
}

interface DealsPayload {
  generated_at?: string;
  europe?: FlightDeal[];
  worldwide?: FlightDeal[];
}

export default defineSource({
  id: "vienna-flight-deals",
  name: "Round-trip flight prices from Vienna",
  repo: "rizabalci/worldwide-flight-bot",
  category: "transport",
  theme: "economy",
  description: "A destination airport with today's cheapest round-trip airfare from Vienna or Bratislava (in euros).",
  color: "#38d9a9",
  unit: "€",
  license: "Travelpayouts API data; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<DealsPayload>(ctx.raw(this.repo, "main", "deals.json"));
    const all = [...(data.europe ?? []), ...(data.worldwide ?? [])];
    if (all.length === 0) throw new Error("No flight deals found in deals.json");
    // Keep the cheapest fare per destination airport.
    const best = new Map<string, FlightDeal>();
    for (const d of all) {
      if (!d.dest) continue;
      const price = num(d.price);
      if (price === undefined) continue;
      const prev = best.get(d.dest);
      if (!prev || price < (num(prev.price) ?? Number.POSITIVE_INFINITY)) best.set(d.dest, d);
    }
    return compact(
      [...best.values()].map((d) => {
        const ap = d.dest ? ctx.gaz.airport(d.dest) : undefined;
        if (!ap) return undefined;
        const price = num(d.price);
        return point(ap.lon, ap.lat, {
          title: `${d.city || ap.city || d.dest} (${d.dest})`,
          value: price,
          label: price !== undefined ? `€${Math.round(price)} from ${d.origin || "VIE"}` : undefined,
          time: data.generated_at,
          key: d.dest,
          extra: {
            origin: d.origin ?? null,
            airline: d.airline ?? null,
            price_eur: price ?? null,
            average_eur: num(d.avg) ?? null,
            transfers: num(d.transfers) ?? null,
            departure: d.departure_at ?? null,
            return: d.return_at ?? null,
          },
        });
      }),
    );
  },
});
