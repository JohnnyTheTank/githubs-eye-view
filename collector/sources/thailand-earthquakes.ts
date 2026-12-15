import { compact, defineSource, num, point } from "../lib/define.ts";

interface ThaiQuake {
  title?: string;
  link?: string;
  latitude?: number;
  longitude?: number;
  depth?: number;
  magnitude?: number;
  time?: string;
}

export default defineSource({
  id: "thailand-earthquakes",
  name: "Earthquakes (Thailand & region, TMD)",
  repo: "Pittawat2542/thailand-earthquake-visualizer",
  category: "nature",
  theme: "hazards",
  description:
    "An earthquake in Thailand or neighbouring Southeast Asia reported by the Thai Meteorological Department in the past week.",
  color: "#ff6b3d",
  unit: "magnitude",
  license: "Thai Meteorological Department data; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<ThaiQuake[]>(ctx.raw(this.repo, "main", "data/earthquakes.json"));
    if (!Array.isArray(rows)) throw new Error("Expected array in data/earthquakes.json");
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
    return compact(
      rows.map((q) => {
        if (!q.time || q.time < cutoff) return undefined;
        const mag = num(q.magnitude);
        const depth = num(q.depth);
        return point(q.longitude, q.latitude, {
          title: q.title?.trim() || "Earthquake",
          value: mag,
          label: mag !== undefined ? `M${mag}` : undefined,
          time: q.time,
          url: q.link && /^https?:\/\//.test(q.link) ? q.link : undefined,
          key: q.link ?? `${q.time}:${q.latitude},${q.longitude}`,
          extra: {
            magnitude: mag ?? null,
            depth_km: depth ?? null,
          },
        });
      }),
    );
  },
});
