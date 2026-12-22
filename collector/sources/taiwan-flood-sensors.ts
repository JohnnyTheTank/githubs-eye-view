import { compact, defineSource, num, point } from "../lib/define.ts";

/** Deeper than this on a road is a broken sensor, not a flood (one reports 24 m). */
const MAX_CM = 500;

export default defineSource({
  id: "taiwan-flood-sensors",
  name: "Street flood sensors in Taiwan",
  repo: "kiang/cit_water",
  category: "infrastructure",
  theme: "hazards",
  description: "A roadside sensor in Taiwan that measures how deep the water stands on the street.",
  unit: "cm of water",
  color: "#3fa9ff",
  license: "Civil IoT Taiwan open data; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "gh-pages", "docs/iot_water.json"));
    if (!Array.isArray(fc.features)) throw new Error("iot_water.json: no features");
    const since = Date.now() - 2 * 86_400_000;
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const cm = num(p.result);
        if (p.unitOfMeasurement !== "cm" || cm === undefined || cm > MAX_CM || cm < -5) return undefined;
        if (!(Date.parse(p.phenomenonTime) >= since)) return undefined;
        const [lon, lat] = f.geometry?.coordinates ?? [];
        // A few sensors are registered with a wrong position far out at sea.
        if (!(lon > 118 && lon < 122.5 && lat > 21.5 && lat < 26.5)) return undefined;
        const depth = Math.max(0, Math.round(cm * 10) / 10);
        return point(lon, lat, {
          title: p.stationName || p.stationCode,
          value: depth,
          label: depth > 0 ? `${depth} cm of water` : "dry",
          time: p.phenomenonTime,
          key: p.stationID,
          extra: { operator: p.authority || null },
        });
      }),
    );
  },
});
