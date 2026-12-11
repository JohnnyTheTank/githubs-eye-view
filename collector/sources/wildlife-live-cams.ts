import { compact, defineSource, point } from "../lib/define.ts";

interface Cam {
  id: string;
  country: string;
  lat: number;
  lng: number;
  name: { en?: string };
  animals?: { en?: string };
  youtube?: { videoId?: string };
  source?: string;
  status?: string;
}

export default defineSource({
  id: "wildlife-live-cams",
  name: "Live wildlife cameras",
  repo: "xian-ai-1057/wildglobe",
  category: "nature",
  theme: "wildlife",
  description: "A public live camera watching wild or sanctuary animals that was streaming at the last check.",
  color: "#00e5ff",
  license: "unspecified",
  async collect(ctx) {
    const cams = await ctx.json<Cam[]>(ctx.raw(this.repo, "main", "src/data/streams.json"));
    if (!Array.isArray(cams) || !cams[0]?.name) throw new Error("streams.json: unexpected format");
    return compact(
      cams
        .filter((c) => c.status !== "offline" && c.status !== "replay" && c.youtube?.videoId)
        .map((c) =>
          // Some cameras stand in private gardens: about 1 km precision.
          point(Math.round(c.lng * 100) / 100, Math.round(c.lat * 100) / 100, {
            title: c.name.en ?? c.id,
            url: `https://www.youtube.com/watch?v=${c.youtube?.videoId}`,
            extra: { animals: c.animals?.en ?? null, operator: c.source ?? null, country: c.country },
          }),
        ),
    );
  },
});
