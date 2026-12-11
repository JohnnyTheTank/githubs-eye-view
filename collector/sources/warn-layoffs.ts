import { defineSource, type GeoFeature, point } from "../lib/define.ts";

const DAYS = 30;

export default defineSource({
  id: "warn-layoffs",
  name: "US mass-layoff notices (WARN)",
  repo: "kadoa-org/layoffs-tracker",
  category: "society",
  theme: "economy",
  description: "A WARN Act notice of a mass layoff or closure filed with a US state in the past 30 days.",
  unit: "employees affected",
  color: "#ff6f59",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "public/data/notices.json"), { maxBytes: 60_000_000 });
    if (!Array.isArray(list)) throw new Error("notices.json: not an array");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const out: GeoFeature[] = [];
    for (const n of list) {
      const date: string | null = n.received_date;
      if (!date || date < since || !n.state) continue;
      const place =
        ctx.gaz.city(n.city, "US", n.state) ??
        (n.county ? ctx.gaz.usCountyByName(String(n.county), n.state) : undefined) ??
        ctx.gaz.usState(n.state);
      if (!place) continue;
      const affected = typeof n.num_affected === "number" && n.num_affected > 0 ? n.num_affected : undefined;
      const f = point(place.lon, place.lat, {
        title: n.company ?? "WARN notice",
        value: affected,
        label: affected ? `${affected} jobs` : undefined,
        time: new Date(date).toISOString(),
        url: n.pdf_url ?? undefined,
        extra: {
          location: [n.city, n.state].filter(Boolean).join(", ") || null,
          type: n.event_type ? String(n.event_type).replace(/_/g, " ") : null,
          effective: n.effective_date ?? null,
          industry: n.industry ?? null,
        },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
