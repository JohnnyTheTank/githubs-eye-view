import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "seoul-public-toilets",
  name: "Seoul public toilets, open day and night",
  repo: "sojw/seoul-nearby",
  category: "society",
  theme: "culture",
  description: "A public or publicly accessible toilet in Seoul that is open around the clock.",
  color: "#90e0ef",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/toilet.json"));
    if (!Array.isArray(list) || list.length < 1000) throw new Error("toilet.json: unexpected shape");
    const features = compact(
      list
        .filter((t) => t.o === "상시")
        .map((t) =>
          point(t.lng, t.lat, {
            title: t.n,
            label: "open 24 hours",
            extra: {
              kind: t.k === "개방화장실" ? "private building, open to all" : "public toilet",
              wheelchair_accessible: t.acc ? "yes" : null,
              address: t.a ?? null,
            },
          }),
        ),
    );
    if (features.length < 100) throw new Error("toilet.json: hardly any round-the-clock toilets");
    return features;
  },
});
