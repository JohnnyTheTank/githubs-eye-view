import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "parana-river-gauges",
  name: "River gauges on the Iguaçu and Paranapanema (Brazil)",
  repo: "dlpena/paineis-bacias",
  category: "nature",
  theme: "weather",
  description: "A river station of Brazil's water agency ANA in two basins of Paraná, with water level, flow and rain.",
  unit: "m water level",
  color: "#2dd4bf",
  license: "unspecified",
  async collect(ctx) {
    const basins = await Promise.all(
      ["iguacu", "paranapanema"].map((b) => ctx.json(ctx.raw(this.repo, "main", `docs/${b}/data/bacia.json`))),
    );
    const stations = new Map<string, any>(
      basins.flatMap((b) => b.trechos.flatMap((t: any) => t.estacoes ?? [])).map((s: any) => [s.codigo, s]),
    );
    const cutoff = Date.now() - 3 * 86_400_000;
    return compact(
      [...stations.values()].map((s) => {
        const level = num(s.cota_m);
        // Timestamps are Brasília time without a zone.
        const time = s.ultimo_instante ? `${s.ultimo_instante}:00-03:00` : undefined;
        if (level === undefined || !time || !(Date.parse(time) >= cutoff)) return undefined;
        return point(s.lon, s.lat, {
          title: s.curto || s.nome,
          value: level,
          label: `${level} m`,
          time,
          key: s.codigo,
          extra: { flow_m3_per_s: num(s.vazao) ?? null, rain_24h_mm: num(s.chuva_24h) ?? null },
        });
      }),
    );
  },
});
