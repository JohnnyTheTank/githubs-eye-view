import { compact, defineSource, point } from "../lib/define.ts";

interface Alert {
  estado: string;
  detectada: string;
  ha: number;
  centro: [number, number];
  clase?: string;
  espacios?: { nombre: string }[];
  municipios?: string[];
}

const KINDS: Record<string, string> = {
  suelo: "bare soil or earthworks",
  vegetacion: "vegetation lost",
  construido: "new construction",
  agua: "new water",
};
const WINDOW_DAYS = 180;

export default defineSource({
  id: "natura-2000-habitat-changes",
  name: "Changes in protected nature (Spain, France)",
  repo: "Asensio94/centinela-natura",
  category: "nature",
  theme: "environment",
  description:
    "Ground inside a protected Natura 2000 site in Cantabria or south-west France where satellites saw a change.",
  unit: "hectares",
  color: "#ff7b54",
  license:
    "Contains modified Copernicus Sentinel data; Natura 2000 and CORINE: European Environment Agency; © OpenStreetMap contributors (ODbL); France: Licence Ouverte 2.0; code MIT",
  async collect(ctx) {
    const alerts: Alert[] = [];
    for (const path of ["data/alertas.json", "data/fr/alertas.json"]) {
      const d = await ctx.json<{ alertas?: Alert[] }>(ctx.raw(this.repo, "main", path));
      if (!Array.isArray(d.alertas)) throw new Error(`${path}: no alertas`);
      alerts.push(...d.alertas);
    }
    const latest =
      alerts
        .map((a) => a.detectada)
        .sort()
        .at(-1) ?? "";
    const from = new Date(Date.parse(latest) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      alerts
        // Discarded, reverted and merged alerts are left out. Land parcel numbers are not read.
        .filter((a) => (a.estado === "confirmada" || a.estado === "provisional") && a.detectada >= from)
        .sort((a, b) => b.detectada.localeCompare(a.detectada))
        .slice(0, 3000)
        .map((a) => {
          const [lat, lon] = a.centro ?? [];
          const status = a.estado === "confirmada" ? "confirmed" : "provisional";
          return point(Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000, {
            title: a.espacios?.[0]?.nombre ?? "Protected site",
            value: a.ha,
            label: `${a.ha} ha`,
            time: `${a.detectada}T12:00:00Z`,
            url: "https://asensio94.github.io/centinela-natura/",
            extra: {
              kind: KINDS[a.clase ?? ""] ?? a.clase ?? null,
              status,
              municipality: a.municipios?.[0] ?? null,
              first_detected: a.detectada,
            },
          });
        }),
    );
  },
});
