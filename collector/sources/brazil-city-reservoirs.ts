import { compact, defineSource, num, point } from "../lib/define.ts";

/** Approximate positions [lon, lat] of the main dam of each water supply system, from general knowledge. */
const POSITIONS: Record<string, [number, number]> = {
  cantareira: [-46.39, -23.17],
  alto_tiete: [-46.01, -23.58],
  guarapiranga: [-46.73, -23.7],
  cotia: [-46.97, -23.74],
  rio_grande: [-46.57, -23.76],
  rio_claro: [-45.93, -23.66],
  sao_lourenço: [-47.12, -23.9],
  rio_manso: [-44.29, -20.17],
  serra_azul: [-44.35, -19.99],
  vargem_das_flores: [-44.15, -19.9],
  descoberto: [-48.19, -15.78],
  santa_maria: [-47.96, -15.66],
};

export default defineSource({
  id: "brazil-city-reservoirs",
  name: "City water reservoirs (Brazil)",
  repo: "fredferramenta/mananciais-data",
  category: "infrastructure",
  theme: "weather",
  description:
    "Stored volume of a reservoir system that supplies drinking water to São Paulo, Belo Horizonte or Brasília.",
  unit: "% full",
  color: "#1fd1f9",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/reservatorios.json"));
    if (!Array.isArray(d?.sistemas)) throw new Error("reservatorios.json has no sistemas array");
    return compact(
      d.sistemas.flatMap((s: any) =>
        (s.reservatorios ?? []).map((r: any) => {
          const xy = POSITIONS[r.id];
          const pct = num(r.volume_pct);
          if (!xy || pct === undefined) return undefined;
          return point(xy[0], xy[1], {
            title: `${r.nome} (${s.nome})`,
            value: pct,
            label: `${pct}% full`,
            time: s.updated_at,
            extra: { water_company: s.empresa ?? null, region_total_pct: num(s.volume_pct) ?? null },
          });
        }),
      ),
    );
  },
});
