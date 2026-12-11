import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "brazil-gnss-stations",
  name: "Satellite positioning reference stations in Brazil",
  repo: "maessa-oliveira/rbmc-mapa",
  category: "infrastructure",
  theme: "space",
  description:
    "A station of Brazil's network that surveyors use to correct satellite positioning, with the days it delivered data.",
  unit: "days with data",
  color: "#c4b5fd",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/rbmc.json"));
    if (!Array.isArray(d.estacoes)) throw new Error("rbmc.json: no estacoes");
    const asked = (d.dias_consultados ?? []).length;
    return compact(
      (d.estacoes as any[]).map((s) =>
        point(s.lon, s.lat, {
          title: `${s.nome}, ${s.uf}`,
          value: s.dias_com_dados,
          label: s.dias_com_dados > 0 ? `data on ${s.dias_com_dados} of ${asked} days` : "no data lately",
          time: d.atualizado_em,
          key: s.id,
          extra: { receiver: s.receptor ?? null, satellite_systems: s.sistemas ?? null },
        }),
      ),
    );
  },
});
