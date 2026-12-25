import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "easa-conflict-zones",
  name: "Airspace airlines are warned off",
  repo: "metacog-osint/cordon",
  category: "transport",
  theme: "flights",
  description:
    "A country whose airspace the EU aviation safety agency currently tells airlines to avoid or treat with caution (conflict zone bulletin).",
  unit: "active bulletins",
  color: "#ff3b6b",
  license: "Reuse with acknowledgement, source: European Union Aviation Safety Agency (EASA); code AGPL-3.0",
  // The upstream checks every half hour and commits only when a bulletin changes.
  cadence: "monthly",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/czibs.json"));
    if (!Array.isArray(d.bulletins)) throw new Error("czibs.json: no bulletins");
    const today = new Date().toISOString().slice(0, 10);
    const countries = new Map<string, any[]>();
    for (const b of d.bulletins) {
      if (b.status !== "active" || (b.valid_until && b.valid_until < today)) continue;
      for (const cc of b.countries ?? []) {
        const list = countries.get(cc) ?? [];
        list.push(b);
        countries.set(cc, list);
      }
    }
    if (!countries.size) throw new Error("czibs.json: no active bulletin");
    return compact(
      [...countries].map(([cc, list]) => {
        const c = ctx.gaz.country(cc);
        if (!c) return undefined;
        const b = list[0];
        return point(c.lon, c.lat, {
          title: c.name,
          value: list.length,
          label: b.number,
          time: b.issued,
          url: "https://www.easa.europa.eu/en/domains/air-operations/czibs",
          extra: {
            bulletins: list.map((x) => x.number).join(", "),
            subject: b.subject,
            airspace: String(b.airspace ?? "").slice(0, 190),
            advice: String(b.recommendation ?? "").slice(0, 190),
            valid_until: b.valid_until ?? null,
          },
        });
      }),
    );
  },
});
