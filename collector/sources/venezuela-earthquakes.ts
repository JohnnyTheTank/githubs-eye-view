import { compact, defineSource, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 30;

type Quake = {
  id: string;
  time: string;
  mag: number | null;
  depth: number | null;
  lat: number;
  lon: number;
  place: string | null;
  url: string | null;
  source: string;
};

export default defineSource({
  id: "venezuela-earthquakes",
  name: "Earthquakes (Venezuela, FUNVISIS)",
  repo: "padronreinaldo/venezuelahelphub",
  category: "nature",
  theme: "hazards",
  description: "An earthquake in or near Venezuela during the past 30 days, as reported by FUNVISIS.",
  unit: "magnitude",
  color: "#ff6b3d",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<Quake[]>(ctx.raw(this.repo, "main", "data/quakes.json"));
    if (!Array.isArray(list)) throw new Error("quakes.json: not an array");
    const cutoff = Date.now() - WINDOW_DAYS * 86_400_000;
    return compact(
      list.map((q) => {
        // The few USGS rows are already in `usgs-earthquakes`.
        if (q.source !== "FUNVISIS" || !(Date.parse(q.time) >= cutoff)) return undefined;
        const mag = num(q.mag);
        return point(q.lon, q.lat, {
          title: q.place?.replace(/\s+/g, " ").trim() || "Earthquake",
          value: mag,
          label: mag !== undefined ? `M${mag}` : undefined,
          time: q.time,
          url: q.url ?? undefined,
          key: q.id,
          extra: { depth_km: num(q.depth) ?? null },
        });
      }),
    );
  },
});
