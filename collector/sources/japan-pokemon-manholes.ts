import { parseNdjson } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-pokemon-manholes",
  name: "Pokémon manhole covers in Japan",
  repo: "nishiokya/pokefuta-tracker",
  category: "society",
  theme: "culture",
  description: "A Pokéfuta, one of the Pokémon-decorated manhole covers set into pavements across Japan.",
  color: "#ffcb05",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseNdjson(await ctx.text(ctx.raw(this.repo, "main", "apps/scraper/pokefuta.ndjson")));
    if (rows.length < 200 || !("lat" in rows[0]) || !("pokemons" in rows[0]))
      throw new Error("pokefuta.ndjson: unexpected shape");
    return compact(
      rows.map((r: any) => {
        if (r.status !== "active" || !r.installed) return undefined;
        const pokemons: string[] = Array.isArray(r.pokemons) ? r.pokemons : [];
        return point(r.lng, r.lat, {
          title: r.place_label || r.title,
          label: pokemons.join("・") || undefined,
          url: String(r.detail_url ?? "").startsWith("https://") ? r.detail_url : undefined,
          extra: { pokemon: pokemons.join(", ") || null, prefecture: r.prefecture || null, address: r.address || null },
        });
      }),
    );
  },
});
