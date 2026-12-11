import { compact, defineSource, point } from "../lib/define.ts";
import { mercatorToLonLat, ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "taiwan-water-outages",
  name: "Water cuts (Taiwan)",
  repo: "kiang/web.water.gov.tw",
  category: "infrastructure",
  theme: "weather",
  description: "An area where Taiwan Water Corporation has a water cut or low pressure announced for now or soon.",
  color: "#90cdf4",
  license: "MIT",
  async collect(ctx) {
    const cases = await ctx.json<any[]>(ctx.raw(this.repo, "master", "raw/getWaterOffCases.json"));
    if (!Array.isArray(cases)) throw new Error("expected a list of cases");
    // "startDate" is midnight local time as a UTC stamp, "startTime" the local hour.
    const at = (date: string, time: string) => {
      const day = new Date(Date.parse(date) + 8 * 3_600_000).toISOString().slice(0, 10);
      return Date.parse(`${day}T${time}+08:00`);
    };
    const now = Date.now();
    return compact(
      cases.map((c) => {
        const start = at(c.startDate, c.startTime);
        const end = at(c.endDate, c.endTime);
        if (c.actualEndTime || !(end >= now)) return undefined;
        const area = c.waterOffArea ?? c.pressureDownArea;
        const rings: [number, number][][] =
          area?.type === "Polygon"
            ? [area.coordinates[0]]
            : area?.type === "MultiPolygon"
              ? area.coordinates.map((p: any) => p[0])
              : [];
        if (!rings.length) return undefined;
        rings.sort((a, b) => b.length - a.length);
        // The areas are given in Web Mercator metres.
        const [lon, lat] = mercatorToLonLat(...ringCentroid(rings[0]!));
        const lowPressure = !c.waterOffArea;
        return point(Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5, {
          title: lowPressure ? "Low water pressure area" : "Water cut area",
          label: c.isSchedule ? "planned" : "unplanned",
          time: new Date(start).toISOString(),
          url: "https://web.water.gov.tw/",
          extra: { until: new Date(end).toISOString(), status: start > now ? "upcoming" : "ongoing", case: c.no },
        });
      }),
    );
  },
});
