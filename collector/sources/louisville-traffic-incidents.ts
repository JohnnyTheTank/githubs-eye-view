import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "louisville-traffic-incidents",
  name: "Louisville highway incidents",
  repo: "markschaver/TRIMARC",
  category: "transport",
  theme: "transit",
  description: "A crash, breakdown or lane blockage reported on a Louisville-area highway in the last seven days.",
  color: "#ff6b6b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/trimarc_geo.geojson"));
    if (!Array.isArray(d?.features)) throw new Error("trimarc_geo.geojson: no features");
    const since = Date.now() - 7 * 86_400_000;
    return compact(
      d.features.map((f: any) => {
        const p = f.properties ?? {};
        const seen = Date.parse(p.first_seen);
        if (!(seen >= since)) return undefined;
        const [lon, lat] = f.geometry?.coordinates ?? [];
        const text = String(p.description ?? "").split(" : ");
        return point(lon, lat, {
          title: p.title || `${p.route} incident`,
          label: text[0] || "Incident",
          time: new Date(seen).toISOString(),
          extra: { route: p.route ?? null },
        });
      }),
    );
  },
});
