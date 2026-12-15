import { compact, defineSource, num, point } from "../lib/define.ts";

interface AirportStatus {
  checked_at?: string;
  flights?: number;
  cancelled?: number;
  foreign?: number;
  foreign_cancelled?: number;
  delayed?: number;
  avg_delay?: number;
}

interface AirlabsPayload {
  generated_at?: string;
  airports?: Record<string, AirportStatus>;
}

export default defineSource({
  id: "middle-east-airport-delays",
  name: "Airport delays in the Middle East",
  repo: "ArrakturIL/regional-osint-feeds",
  category: "transport",
  theme: "flights",
  description:
    "A major airport in the Levant or Persian Gulf with its latest delayed and cancelled flights and average delay.",
  color: "#ff9d5c",
  unit: "min avg delay",
  license: "AirLabs schedule data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<AirlabsPayload>(ctx.raw(this.repo, "main", "data/airlabs-context.json"));
    if (!data.airports || typeof data.airports !== "object") {
      throw new Error("Expected airports object in data/airlabs-context.json");
    }
    return compact(
      Object.entries(data.airports).map(([iata, s]) => {
        const ap = ctx.gaz.airport(iata);
        if (!ap) return undefined;
        const avg = num(s.avg_delay);
        const delayed = num(s.delayed) ?? 0;
        const cancelled = num(s.cancelled) ?? 0;
        const parts = [
          avg !== undefined ? `${Math.round(avg)} min avg delay` : undefined,
          `${delayed} delayed`,
          cancelled > 0 ? `${cancelled} cancelled` : undefined,
        ].filter(Boolean);
        return point(ap.lon, ap.lat, {
          title: `${ap.city || iata} (${iata})`,
          value: avg ?? delayed,
          label: parts.join(" · "),
          time: s.checked_at ?? data.generated_at,
          key: iata,
          extra: {
            flights_checked: num(s.flights) ?? null,
            delayed,
            cancelled,
            avg_delay_min: avg !== undefined ? Math.round(avg) : null,
            foreign_flights: num(s.foreign) ?? null,
          },
        });
      }),
    );
  },
});
