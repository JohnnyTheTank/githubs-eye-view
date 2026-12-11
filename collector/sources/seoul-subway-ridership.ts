import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "seoul-subway-ridership",
  name: "Seoul subway boardings",
  repo: "Parvis123/seoul-crowd",
  category: "transport",
  theme: "transit",
  description: "Average number of people entering each Seoul subway station per day in the latest month.",
  unit: "boardings per day",
  color: "#6c8cff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/stations.json"));
    if (!Array.isArray(d.stations) || !d.coordinates) throw new Error("stations.json: unexpected format");
    const stations = new Map<string, { en: string; total: number; lines: string[] }>();
    for (const s of d.stations) {
      const month = s.monthly?.at(-1);
      if (!month) continue;
      const st = stations.get(s.station) ?? { en: s.label || s.station, total: 0, lines: [] as string[] };
      st.total += month;
      st.lines.push(s.line);
      stations.set(s.station, st);
    }
    return compact(
      [...stations].map(([name, st]) => {
        // coordinates: station name → [[line, lat, lon], …]; take the middle of its platforms.
        const at: [string, number, number][] | undefined = d.coordinates[name];
        if (!at?.length) return undefined;
        const lat = at.reduce((a, c) => a + c[1], 0) / at.length;
        const lon = at.reduce((a, c) => a + c[2], 0) / at.length;
        const perDay = Math.round(st.total / (d.month_days || 30));
        return point(Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5, {
          title: `${st.en} (${name})`,
          value: perDay,
          label: `${perDay.toLocaleString("en-US")} a day`,
          time: `${d.month}-01`,
          extra: { month: d.month, lines: st.lines.join(", ") },
        });
      }),
    );
  },
});
