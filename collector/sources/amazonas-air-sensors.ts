import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "amazonas-air-sensors",
  name: "Air quality sensors in Amazonas (Brazil)",
  repo: "UFAMCCA/qualiar_BETA",
  category: "nature",
  theme: "environment",
  description: "A low-cost air sensor of a university or state agency in Amazonas with its corrected PM2.5 reading.",
  unit: "µg/m³ PM2.5",
  color: "#a3e635",
  license: "GPL-3.0",
  async collect(ctx) {
    const regions = await ctx.json<{ regioes: { pasta: string }[] }>(
      ctx.raw(this.repo, "main", "docs/data/regioes.json"),
    );
    const files = await Promise.all(
      regions.regioes.map((r) => ctx.json(ctx.raw(this.repo, "main", `docs/${r.pasta}qualiar.json`))),
    );
    // A sensor near two towns is listed in both regions.
    const sensors = new Map<number, any>(files.flatMap((f) => f.sensores ?? []).map((s: any) => [s.id, s]));
    return compact(
      [...sensors.values()].map((s) => {
        const pm = num(s.pm);
        if (!s.valido || pm === undefined) return undefined;
        return point(s.lon, s.lat, {
          title: String(s.nome).replace(/_/g, " "),
          value: pm,
          label: `${pm} µg/m³`,
          time: s.visto,
          key: String(s.id),
          extra: { temperature_c: num(s.t) ?? null, humidity_percent: num(s.ur) ?? null },
        });
      }),
    );
  },
});
