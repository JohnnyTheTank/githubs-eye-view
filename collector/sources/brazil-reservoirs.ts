import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "dlpena/mapa-reservatorios";

type Reservoir = {
  nome: string;
  tipo: string;
  uf: string;
  rio: string;
  bacia: string;
  lat: number;
  lon: number;
  pct: number | null;
  data_med: string;
};

export default defineSource({
  id: "brazil-reservoirs",
  name: "Dams and reservoirs in Brazil",
  repo: REPO,
  category: "infrastructure",
  theme: "weather",
  description:
    "A reservoir tracked by Brazil's water agency ANA (northeastern dams and the national power grid) and how full it is.",
  unit: "% of useful volume",
  color: "#1e9bff",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json<{ registros: Reservoir[] }>(ctx.raw(REPO, "main", "docs/dados.json"));
    const cutoff = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      data.registros.map((r) => {
        // Dates are written dd/mm/yyyy; many small dams have not been read for years.
        const [d, m, y] = (r.data_med ?? "").split("/");
        const date = `${y}-${m}-${d}`;
        const pct = num(r.pct);
        if (!y || date < cutoff || pct === undefined || pct < 0 || pct > 150) return undefined;
        return point(num(r.lon), num(r.lat), {
          title: `${r.nome} (${r.uf})`,
          value: pct,
          label: `${Math.round(pct)}% full`,
          time: date,
          extra: { river: r.rio || null, basin: r.bacia || null, kind: r.tipo || null },
        });
      }),
    );
  },
});
