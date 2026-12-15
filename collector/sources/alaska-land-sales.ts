import { compact, defineSource, point } from "../lib/define.ts";

interface LandSale {
  id?: string;
  title?: string;
  summary?: string;
  source?: string;
  sourceUrl?: string;
  articleUrl?: string;
  timestamp?: string;
  region?: string;
  topic?: string;
  lat?: number;
  lng?: number;
}

export default defineSource({
  id: "alaska-land-sales",
  name: "State land and resource sales (Alaska)",
  repo: "alaskaintel/alaskaintel-json",
  category: "society",
  theme: "economy",
  description: "A land or natural-resource sale notice published by the Alaska Department of Natural Resources.",
  color: "#fb923c",
  license: "Alaska Department of Natural Resources public records; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<LandSale[]>(ctx.raw(this.repo, "main", "data/land_sales/latest_landsales.json"));
    if (!Array.isArray(rows)) throw new Error("Expected array in latest_landsales.json");
    return compact(
      rows.map((r) => {
        const url = r.sourceUrl || r.articleUrl;
        return point(r.lng, r.lat, {
          title: r.title?.replace(/^\[DNR Resource Sale\]\s*/i, "").trim() || "Alaska DNR sale",
          label: r.region || r.topic,
          time: r.timestamp,
          url: url && /^https?:\/\//.test(url) ? url : undefined,
          key: r.id ?? r.title,
          extra: {
            summary: r.summary ?? null,
            region: r.region ?? null,
            source: r.source ?? null,
          },
        });
      }),
    );
  },
});
