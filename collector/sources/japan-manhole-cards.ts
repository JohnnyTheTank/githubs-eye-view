import { defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-manhole-cards",
  name: "Where Japan hands out manhole cards",
  repo: "mkakh/mhcard-map",
  category: "society",
  theme: "culture",
  description: "A place in Japan that gives away collectible cards showing a local manhole cover design.",
  unit: "card designs",
  color: "#b08968",
  license:
    "Card and facility data belongs to its rights holders and is not covered by the repository's licence; code MIT",
  async collect(ctx) {
    const cards = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/locations.json"));
    if (!Array.isArray(cards) || cards.length < 500 || !("cardName" in cards[0]))
      throw new Error("locations.json: unexpected shape");
    // One desk often hands out several designs, so cards are grouped by position.
    const places = new Map<string, any[]>();
    for (const c of cards) {
      if (c.status !== "配布中" || c.coordinateAccuracy !== "address") continue;
      const key = `${c.lat},${c.lng}`;
      const list = places.get(key);
      if (list) list.push(c);
      else places.set(key, [c]);
    }
    const features: GeoFeature[] = [];
    for (const list of places.values()) {
      const first = list[0];
      const f = point(first.lng, first.lat, {
        title: first.place,
        value: list.length,
        label: list.map((c) => c.cardName).join(", "),
        url: String(first.sourceUrl ?? "").startsWith("https://") ? first.sourceUrl : undefined,
        extra: {
          cards: list.map((c) => c.cardName).join(", "),
          address: first.address || null,
          hours: first.hours ? String(first.hours).replace(/\n/g, " ").slice(0, 160) : null,
        },
      });
      if (f) features.push(f);
    }
    if (features.length < 300) throw new Error("locations.json: hardly any places handing out cards");
    return features;
  },
});
