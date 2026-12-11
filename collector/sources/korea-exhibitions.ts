import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "korea-exhibitions",
  name: "Exhibitions in South Korea",
  repo: "allmytown-cpu/art-map",
  category: "society",
  theme: "culture",
  description: "A South Korean museum, gallery or hall and how many exhibitions it is showing today.",
  unit: "exhibitions",
  color: "#b8c0ff",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/events.json"));
    if (!Array.isArray(list) || list.length < 300) throw new Error("events.json: unexpected shape");
    // Dates are Korean calendar days; ISO dates compare as strings.
    const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
    const halls = new Map<string, any[]>();
    for (const e of list) {
      if (e.category !== "exhibition" || !(e.start <= today && e.end >= today)) continue;
      if (typeof e.lat !== "number" || typeof e.lng !== "number") continue;
      const key = `${e.lat.toFixed(4)},${e.lng.toFixed(4)}`;
      const hall = halls.get(key);
      if (hall) hall.push(e);
      else halls.set(key, [e]);
    }
    const features = compact(
      [...halls.values()].map((shows) => {
        const first = shows[0];
        const n = shows.length;
        return point(first.lng, first.lat, {
          title: first.place || first.title,
          value: n,
          label: n === 1 ? "1 exhibition" : `${n} exhibitions`,
          url: String(first.url ?? "").startsWith("http") ? first.url : undefined,
          extra: {
            showing: [...new Set(shows.map((s) => String(s.title).slice(0, 60)))].slice(0, 3).join(" · "),
            district: [first.area, first.sigungu].filter(Boolean).join(" ") || null,
          },
        });
      }),
    );
    if (features.length < 30) throw new Error("events.json: hardly any current exhibitions");
    return features;
  },
});
