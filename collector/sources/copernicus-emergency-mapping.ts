import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 120;

export default defineSource({
  id: "copernicus-emergency-mapping",
  name: "Disasters mapped from space",
  repo: "metacog-osint/elements",
  category: "nature",
  theme: "hazards",
  description: "A disaster for which the EU's Copernicus service was asked to map the damage from satellites.",
  color: "#6c8cff",
  license:
    "Free and open (attribution required), source: Copernicus Emergency Management Service, © European Union; code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/cems.json"));
    if (!Array.isArray(d?.records)) throw new Error("cems.json: no records");
    const since = Date.now() - DAYS * 86_400_000;
    return compact(
      d.records.map((r: any) => {
        if (!(Date.parse(r.activated) >= since)) return undefined;
        return point(r.lon, r.lat, {
          title: r.name,
          label: r.category,
          time: r.activated,
          url: `https://mapping.emergency.copernicus.eu/activations/${r.code}`,
          extra: {
            activation: r.code,
            event_date: String(r.event ?? "").slice(0, 10) || null,
            mapping: r.closed ? "finished" : "still running",
            source: "Copernicus Emergency Management Service, © European Union",
          },
        });
      }),
    );
  },
});
