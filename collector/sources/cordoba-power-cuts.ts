import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "cordoba-power-cuts",
  name: "Planned power cuts in Córdoba, Argentina",
  repo: "NicolasGonzalezSueyro/tengo-luz",
  category: "infrastructure",
  theme: "energy",
  description:
    "A planned maintenance power cut announced for a neighbourhood or town of Córdoba province, today or in the coming days.",
  unit: "hours without power",
  color: "#ffd000",
  license: "unspecified",
  async collect(ctx) {
    const url = (f: string) => ctx.raw(this.repo, "main", `data/${f}`);
    const [cuts, city, province] = await Promise.all([
      ctx.json<any[]>(url("mantenimientos.json")),
      ctx.json(url("barrios.geojson")),
      ctx.json(url("barrios-interior.geojson")),
    ]);
    if (!Array.isArray(cuts)) throw new Error("mantenimientos.json: not a list");
    const places = new Map<string, [number, number]>();
    for (const f of [...city.features, ...province.features]) {
      const g = f.geometry;
      const ring = g?.type === "Polygon" ? g.coordinates[0] : g?.type === "MultiPolygon" ? g.coordinates[0][0] : null;
      const name = f.properties?.nombre;
      if (name && ring && !places.has(name)) places.set(name, ringCentroid(ring));
    }
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(new Date());
    const hours = (from: string, to: string) => {
      const [a, b] = [from, to].map((t) => Number(t?.slice(0, 2)) + Number(t?.slice(3, 5)) / 60);
      const h = Math.round((b - a) * 10) / 10;
      return h > 0 ? h : undefined;
    };
    return compact(
      cuts
        .filter((c) => c.fecha >= today)
        .map((c) => {
          const names: string[] = c.barrios ?? [];
          // The announced street block, else the first named neighbourhood, else the town.
          const at =
            (c.sector?.length ? ringCentroid(c.sector) : undefined) ??
            names.map((n) => places.get(n)).find(Boolean) ??
            (() => {
              const t = ctx.gaz.city(c.localidad, "AR", "05");
              return t ? ([t.lon, t.lat] as [number, number]) : undefined;
            })();
          if (!at) return undefined;
          const h = hours(c.desde, c.hasta);
          return point(at[0], at[1], {
            title: names.length ? `${names.slice(0, 3).join(", ")}, ${c.localidad}` : c.localidad,
            value: h,
            label: `${c.fecha} ${c.desde}–${c.hasta}`,
            time: `${c.fecha}T${c.desde}:00-03:00`,
            url: c.fuente,
            extra: { coverage: c.afectacion ?? null },
          });
        }),
    );
  },
});
