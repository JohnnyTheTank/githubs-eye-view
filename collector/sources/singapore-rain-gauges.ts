import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "singapore-rain-gauges",
  name: "Rain gauges in Singapore",
  repo: "ddanieltan/sg-hourly-rainfall",
  category: "nature",
  theme: "weather",
  description: "A rain gauge in Singapore with the rain of its latest five minutes.",
  unit: "mm in 5 minutes",
  color: "#818cf8",
  license: "Singapore Open Data Licence v1.0, National Environment Agency via data.gov.sg; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "api-open.data.gov.sg-v2-real-time-api-rainfall.json"));
    const reading = d?.data?.readings?.[0];
    if (!Array.isArray(d?.data?.stations) || !Array.isArray(reading?.data))
      throw new Error("rainfall: unexpected format");
    const mm = new Map<string, unknown>(reading.data.map((r: any) => [r.stationId, r.value]));
    return compact(
      d.data.stations.map((s: any) => {
        const v = num(mm.get(s.id));
        if (v === undefined) return undefined;
        return point(s.location?.longitude, s.location?.latitude, {
          title: s.name,
          value: v,
          label: `${v} mm in 5 minutes`,
          time: reading.timestamp,
          key: s.id,
        });
      }),
    );
  },
});
