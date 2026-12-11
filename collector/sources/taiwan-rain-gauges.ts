import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "taiwan-rain-gauges",
  name: "Taiwan rain gauges",
  repo: "xuan-weather/xuan-weather",
  category: "nature",
  theme: "weather",
  description: "Rain that fell in the last 24 hours at an automatic gauge in Taiwan (Central Weather Administration).",
  unit: "mm in 24 h",
  color: "#4895ef",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/cwa-O-A0002-001.json"));
    const stations = d?.cwaopendata?.dataset?.Station;
    if (!Array.isArray(stations)) throw new Error("O-A0002-001: no stations");
    return compact(
      stations.map((s: any) => {
        const mm = num(s.RainfallElement?.Past24hr?.Precipitation);
        const at = s.GeoInfo?.Coordinates?.find((c: any) => c.CoordinateName === "WGS84");
        // The agency marks missing readings with negative codes.
        if (mm === undefined || mm < 0 || !at) return undefined;
        return point(at.StationLongitude, at.StationLatitude, {
          title: `${s.StationName}, ${s.GeoInfo.CountyName}`,
          value: mm,
          label: `${mm} mm`,
          time: s.ObsTime?.DateTime,
          extra: { last_hour_mm: Math.max(0, num(s.RainfallElement?.Past1hr?.Precipitation) ?? 0) },
        });
      }),
    );
  },
});
