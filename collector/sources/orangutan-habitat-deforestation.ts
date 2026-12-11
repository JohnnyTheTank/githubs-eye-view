import { compact, defineSource, point } from "../lib/define.ts";

const SPECIES = {
  pongo_abelii: "Sumatran orangutan",
  pongo_pygmaeus: "Bornean orangutan",
  pongo_tapanuliensis: "Tapanuli orangutan",
};
/** Grid cell size in degrees (about 5 km). */
const CELL = 0.05;

interface Cell {
  species: string;
  x: number;
  y: number;
  n: number;
  first: string;
  last: string;
}

export default defineSource({
  id: "orangutan-habitat-deforestation",
  name: "Forest loss alerts in orangutan habitat",
  repo: "sergewich/orangutan-dashboard",
  category: "nature",
  theme: "environment",
  description:
    "A 5 km square inside the range of an orangutan species with satellite deforestation alerts in the latest data.",
  unit: "alerts",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const cells = new Map<string, Cell>();
    for (const [key, name] of Object.entries(SPECIES)) {
      const fc = await ctx.json(ctx.raw(this.repo, "master", `data/deforestation/${key}_integrated_alerts.geojson`));
      if (!Array.isArray(fc?.features)) throw new Error(`${key}: not a FeatureCollection`);
      for (const f of fc.features) {
        const [lon, lat] = f.geometry?.coordinates ?? [];
        const date = String(f.properties?.date ?? "");
        if (typeof lon !== "number" || typeof lat !== "number" || !date) continue;
        const x = Math.floor(lon / CELL);
        const y = Math.floor(lat / CELL);
        const id = `${key}|${x}|${y}`;
        const c = cells.get(id) ?? { species: name, x, y, n: 0, first: date, last: date };
        c.n++;
        if (date < c.first) c.first = date;
        if (date > c.last) c.last = date;
        cells.set(id, c);
      }
    }
    const round = (v: number) => Math.round(v * 1000) / 1000;
    return compact(
      [...cells.values()]
        .sort((a, b) => b.n - a.n)
        .slice(0, 3000)
        .map((c) =>
          point(round((c.x + 0.5) * CELL), round((c.y + 0.5) * CELL), {
            title: `Forest loss in ${c.species} habitat`,
            value: c.n,
            label: `${c.n} alerts`,
            time: `${c.last}T12:00:00Z`,
            url: "https://www.globalforestwatch.org/map/",
            extra: { species: c.species, alerts: c.n, first_alert: c.first, latest_alert: c.last },
          }),
        ),
    );
  },
});
