import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "ouagadougou-duty-pharmacies",
  name: "Pharmacies on duty in Ouagadougou",
  repo: "Skalphack/pharmacies-garde-ouaga",
  category: "society",
  theme: "health",
  description: "A pharmacy in Ouagadougou, Burkina Faso, that is on duty this week.",
  color: "#00d68f",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "pharmacies_garde_ouaga.json"));
    if (!Array.isArray(list) || !list.length) throw new Error("pharmacies_garde_ouaga.json: empty");
    return compact(
      list
        .filter((p) => p.statut === "en_garde")
        .map((p) =>
          point(p.lng, p.lat, {
            title: p.nom,
            label: "on duty",
            time: p.date,
            extra: { address: p.adresse ?? null, listed_on: p.date ?? null },
          }),
        ),
    );
  },
});
