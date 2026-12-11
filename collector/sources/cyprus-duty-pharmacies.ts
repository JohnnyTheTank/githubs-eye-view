import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "cyprus-duty-pharmacies",
  name: "Pharmacies on call in Cyprus",
  repo: "AlexOpus6/oncallpharm-cy",
  category: "society",
  theme: "health",
  description: "A pharmacy in Cyprus that is on call tonight, from the health ministry's rota.",
  color: "#52b788",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/pharmacies.json"));
    if (!Array.isArray(d?.pharmacies) || !d.pharmacies.length) throw new Error("pharmacies.json: unexpected shape");
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Nicosia" }).format(new Date());
    // The file holds the next few days; show tonight's, or the first listed night if tonight has passed it by.
    const dates = [...new Set<string>(d.pharmacies.map((p: any) => p.date))].sort();
    const night = dates.find((x) => x >= today);
    if (!night) throw new Error("pharmacies.json: the rota is out of date");
    // Rota entries carry the pharmacist's own name and home number; neither is copied.
    return compact(
      d.pharmacies
        .filter((p: any) => p.date === night)
        .map((p: any) =>
          point(p.lng, p.lat, {
            title: `On-call pharmacy, ${p.municipality}`,
            label: "on call tonight",
            time: night,
            url: d.source_page,
            extra: {
              night_of: night,
              district: p.district ?? null,
              address: p.address ?? null,
              pharmacy_phone: p.pharmacy_phone || null,
            },
          }),
        ),
    );
  },
});
