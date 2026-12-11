import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 365;
const TYPES: Record<string, string> = { DR: "major disaster", EM: "emergency", FM: "fire management" };

export default defineSource({
  id: "us-disaster-declarations",
  name: "US federal disaster declarations",
  repo: "Green1761/disaster-dashboard",
  category: "society",
  theme: "hazards",
  description: `A US state or territory and how many FEMA disaster declarations it received in the past ${DAYS} days.`,
  unit: "declarations in 12 months",
  color: "#ff5d8f",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json(ctx.raw(this.repo, "main", "data/declarations_all.json"));
    if (!Array.isArray(data?.declarations)) throw new Error("declarations_all.json has no declarations array");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const byState = new Map<string, any[]>();
    for (const d of data.declarations) {
      if (!(d.declared >= since)) continue;
      const list = byState.get(d.state);
      if (list) list.push(d);
      else byState.set(d.state, [d]);
    }
    return compact(
      [...byState].map(([code, list]) => {
        // Territories that the gazetteer does not know are left out.
        const state = ctx.gaz.usState(code);
        if (!state) return undefined;
        const latest = list.reduce((a, b) => (b.declared > a.declared ? b : a));
        const count = (type: string) => list.filter((d) => d.type === type).length;
        return point(state.lon, state.lat, {
          title: state.name,
          value: list.length,
          label: `${list.length} declaration${list.length === 1 ? "" : "s"}`,
          time: `${latest.declared}T00:00:00Z`,
          url: `https://www.fema.gov/disaster/${latest.n}`,
          extra: {
            major_disasters: count("DR"),
            emergencies: count("EM"),
            fire_assistance: count("FM"),
            latest: `${latest.name ?? latest.incident} (${TYPES[latest.type] ?? latest.type}, ${latest.declared})`,
          },
        });
      }),
    );
  },
});
