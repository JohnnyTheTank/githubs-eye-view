import { compact, defineSource, num, point } from "../lib/define.ts";

interface PlanFeature {
  geometry?: { type?: string; coordinates?: [number, number] };
  properties?: {
    name?: string;
    date?: string;
    year?: number;
    stage?: string;
    plan_type?: string;
    location?: string;
    asia_id?: string;
    decision_url?: string;
  };
}

export default defineSource({
  id: "helsinki-city-plans",
  name: "City-planning decisions (Helsinki)",
  repo: "kpkoskinen/lautakuntamuistiot",
  category: "society",
  theme: "culture",
  description: "A recent Helsinki zoning, street-plan or public-consultation decision from hel.fi.",
  color: "#a78bfa",
  license: "City of Helsinki open data (hel.fi); repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json<{ features?: PlanFeature[] }>(ctx.raw(this.repo, "main", "data/umap/all.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("Expected features array in data/umap/all.geojson");
    const minYear = new Date().getUTCFullYear() - 1;
    const recent = fc.features.filter((f) => (num(f.properties?.year) ?? 0) >= minYear);
    return compact(
      recent.map((f) => {
        if (f.geometry?.type !== "Point") return undefined;
        const p = f.properties ?? {};
        const label = [p.plan_type, p.stage].filter(Boolean).join(" · ") || undefined;
        return point(f.geometry.coordinates?.[0], f.geometry.coordinates?.[1], {
          title: p.name || p.location || "Helsinki plan",
          label,
          time: p.date ? `${p.date}T00:00:00Z` : undefined,
          url: p.decision_url && /^https?:\/\//.test(p.decision_url) ? p.decision_url : undefined,
          key: p.asia_id ?? p.name,
          extra: {
            plan_type: p.plan_type ?? null,
            stage: p.stage ?? null,
            district: p.location ?? null,
          },
        });
      }),
    );
  },
});
