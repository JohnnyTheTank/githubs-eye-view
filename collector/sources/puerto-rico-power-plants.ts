import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Plant site → [lon, lat]. Coordinates from the repo's own grid map (data/transmission.json);
 * hydro plants are placed at the substation of the same name.
 */
const SITES: Record<string, [number, number]> = {
  Aguirre: [-66.255, 17.975],
  AES: [-66.12, 17.965],
  "Costa Sur": [-66.8, 18.005],
  EcoEléctrica: [-66.705, 18.0],
  "San Juan": [-66.085, 18.425],
  "Palo Seco": [-66.16, 18.448],
  Mayagüez: [-67.157, 18.214],
  Cambalache: [-66.699, 18.4705],
  "Vega Baja": [-66.405, 18.47],
  Jobos: [-66.18, 17.995],
  Daguao: [-65.682, 18.218],
  Yabucoa: [-65.865, 18.042],
  "Dos Bocas": [-66.6672, 18.3096],
  Caonillas: [-66.7138, 18.2783],
  "Toro Negro": [-66.4867, 18.1084],
};

export default defineSource({
  id: "puerto-rico-power-plants",
  name: "Puerto Rico power plant output",
  repo: "EidenGarcia/pr-generation-dashboard",
  category: "infrastructure",
  theme: "energy",
  description: "Electricity a Puerto Rican power plant is generating right now (PREPA's operational feed).",
  unit: "MW",
  color: "#ff7a59",
  license: "unspecified",
  async collect(ctx) {
    const units = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/live_units.json"));
    if (!Array.isArray(units) || !units.length) throw new Error("live_units.json: empty");
    const time = String(units[0].snapshot);
    if (!(Date.now() - Date.parse(time) < 3 * 86_400_000)) throw new Error(`stale: ${time}`);
    const totals = new Map<string, { mw: number; units: number; running: number; fuels: Set<string> }>();
    for (const u of units) {
      // Peaker units are named after their site; other units belong to the plant ("Aguirre CC 1" → Aguirre).
      const label = String(u.plant).startsWith("GT stations") ? String(u.unit) : String(u.plant);
      const site = Object.keys(SITES).find((s) => label.startsWith(s));
      const mw = num(u.mw);
      if (!site || mw === undefined) continue;
      const t = totals.get(site) ?? { mw: 0, units: 0, running: 0, fuels: new Set<string>() };
      t.mw += Math.max(0, mw);
      t.units++;
      if (mw > 0.5) t.running++;
      t.fuels.add(String(u.fuel));
      totals.set(site, t);
    }
    return compact(
      [...totals].map(([site, t]) => {
        const mw = Math.round(t.mw);
        return point(SITES[site][0], SITES[site][1], {
          title: `${site} power plant`,
          value: mw,
          label: `${mw} MW`,
          time: new Date(time).toISOString(),
          url: "https://github.com/EidenGarcia/pr-generation-dashboard",
          extra: { units: t.units, units_generating: t.running, fuel: [...t.fuels].join(", ") },
        });
      }),
    );
  },
});
