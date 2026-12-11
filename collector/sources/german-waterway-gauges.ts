import { compact, defineSource, num, point } from "../lib/define.ts";

// These four are already on the map as "rhine-water-levels".
const ELSEWHERE = new Set(["DUISBURG-RUHRORT", "KAUB", "KÖLN", "MANNHEIM"]);
const STATES: Record<string, string> = { low: "Low water", normal: "Normal", high: "High water" };

export default defineSource({
  id: "german-waterway-gauges",
  name: "German waterway water levels",
  repo: "Mottalib-10M/pegelheute.de",
  category: "nature",
  theme: "weather",
  description: "Latest water level at a gauge on a German federal waterway such as the Elbe, Rhine or Danube.",
  unit: "cm",
  color: "#3a86ff",
  license: "DL-DE-Zero-2.0 (PEGELONLINE data)",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "src/data/pegel.json"));
    if (!Array.isArray(d?.stations)) throw new Error("pegel.json: no stations array");
    const since = Date.now() - 3 * 86_400_000;
    return compact(
      d.stations.map((s: any) => {
        const v = num(s.cur?.v);
        if (v === undefined || ELSEWHERE.has(s.name) || !(Date.parse(s.cur.t) >= since)) return undefined;
        const prev = num(s.prev?.v);
        const state = STATES[s.cur.mnwMhw];
        return point(s.lon, s.lat, {
          title: `${s.water}: ${s.name}`,
          value: v,
          label: state ? `${v} cm (${state.toLowerCase()})` : `${v} cm`,
          time: new Date(s.cur.t).toISOString(),
          extra: {
            change_24h_cm: prev === undefined ? null : Math.round(v - prev),
            river_km: num(s.km) ?? null,
          },
        });
      }),
    );
  },
});
