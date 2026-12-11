import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "italy-strong-motion-stations",
  name: "Strong-motion stations (Italy)",
  repo: "pcm-dpc/DPC-Rete-Accelerometrica-Nazionale-RAN",
  category: "infrastructure",
  theme: "hazards",
  description: "An active accelerometer of Italy's national network that records strong shaking during earthquakes.",
  color: "#ffb4a2",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "master", "anagrafica_stazioni/elenco_stazioni.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("elenco_stazioni.geojson: no features");
    return compact(
      fc.features
        .filter((f: any) => f.properties.stato === "ATTIVA")
        .map((f: any) => {
          const p = f.properties;
          return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
            title: String(p.nome).replaceAll("_", " "),
            label: `station ${p.sta}`,
            extra: {
              municipality: p.comune ?? null,
              region: p.regione ?? null,
              installed: p.installazione ?? null,
            },
          });
        }),
    );
  },
});
