import { compact, defineSource, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 30;

type Quake = {
  id: string;
  latitude: number | null;
  longitude: number | null;
  depth: number | null;
  mag: number | null;
  location: string | null;
  state_region: string | null;
  time_utc: string | null;
};

export default defineSource({
  id: "myanmar-earthquakes",
  name: "Earthquakes (Myanmar)",
  repo: "akzedevops/mmeqopendata",
  category: "nature",
  theme: "hazards",
  description: "An earthquake in or near Myanmar during the past 30 days, from the Myanmar Earthquake Alert open data.",
  unit: "magnitude",
  color: "#ff6b3d",
  license: "Open data, source: USGS/ISC via the Myanmar Earthquake API (mmeq.akze.net); code MIT",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const file = (y: number) => ctx.raw(this.repo, "master", `quake_exports/json/yearly/earthquakes_${y}.json`);
    let text: string;
    try {
      text = await ctx.text(file(year));
    } catch {
      // Early January, before the new year's file exists.
      text = await ctx.text(file(year - 1));
    }
    // The export writes Python's bare NaN, which is not JSON.
    const data = JSON.parse(text.replace(/\bNaN\b/g, "null")) as { earthquakes: Quake[] };
    if (!Array.isArray(data.earthquakes)) throw new Error("no earthquakes array");
    const cutoff = Date.now() - WINDOW_DAYS * 86_400_000;
    return compact(
      data.earthquakes.map((q) => {
        if (!q.time_utc) return undefined;
        const t = Date.parse(`${q.time_utc.replace(" ", "T")}Z`);
        if (!(t >= cutoff)) return undefined;
        const mag = num(q.mag);
        return point(q.longitude, q.latitude, {
          title: q.location ?? "Earthquake",
          value: mag,
          label: mag !== undefined ? `M${mag}` : undefined,
          time: new Date(t).toISOString(),
          key: q.id,
          extra: { depth_km: num(q.depth) ?? null, region: q.state_region },
        });
      }),
    );
  },
});
