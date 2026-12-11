import { compact, defineSource, point } from "../lib/define.ts";

/** District id → [name, lon, lat] of its approximate centre. */
const DISTRICTS: Record<string, [string, number, number]> = {
  blackriver: ["Black River", 57.4, -20.33],
  flacq: ["Flacq", 57.72, -20.22],
  grandport: ["Grand Port", 57.65, -20.39],
  moka: ["Moka", 57.58, -20.22],
  pamplemousses: ["Pamplemousses", 57.57, -20.1],
  plainewilhems: ["Plaines Wilhems", 57.49, -20.3],
  portlouis: ["Port Louis", 57.5, -20.16],
  rivieredurempart: ["Rivière du Rempart", 57.66, -20.07],
  savanne: ["Savanne", 57.52, -20.45],
  rodrigues: ["Rodrigues", 63.43, -19.72],
};

export default defineSource({
  id: "mauritius-power-cuts",
  name: "Planned power cuts in Mauritius",
  repo: "MrSunshyne/mauritius-dataset-electricity",
  category: "infrastructure",
  theme: "energy",
  description:
    "Planned electricity interruptions announced by the Central Electricity Board for today and the coming days, counted per district.",
  unit: "planned cuts",
  color: "#ffc857",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/power-outages.latest.json"));
    if (!Array.isArray(d.today) || !Array.isArray(d.future)) throw new Error("unexpected power-outages.latest.json");
    const byDistrict = new Map<string, { locality: string; from: string }[]>();
    // Street names are left out; localities are enough.
    for (const o of [...d.today, ...d.future] as { district: string; locality: string; from: string }[]) {
      const list = byDistrict.get(o.district) ?? [];
      list.push(o);
      byDistrict.set(o.district, list);
    }
    return compact(
      [...byDistrict].map(([id, list]) => {
        const c = DISTRICTS[id];
        if (!c) return undefined;
        list.sort((a, b) => a.from.localeCompare(b.from));
        return point(c[1], c[2], {
          title: `${c[0]}, Mauritius`,
          value: list.length,
          label: `${list.length} planned cut${list.length === 1 ? "" : "s"}`,
          time: list[0].from,
          url: "https://ceb.mu/customer-corner/power-outage-information",
          extra: {
            localities: [...new Set(list.map((o) => o.locality))].slice(0, 8).join(", "),
            next: list[0].from,
          },
        });
      }),
    );
  },
});
