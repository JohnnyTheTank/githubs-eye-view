import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "amazon-river-levels",
  name: "River levels in the Amazon",
  repo: "thiagosfsilva/amazon-hydro-monitor",
  category: "nature",
  theme: "weather",
  description: "Latest daily water level at a river gauge in the Brazilian Amazon, from the water agency ANA.",
  unit: "m",
  color: "#2dd4bf",
  license: "unspecified",
  async collect(ctx) {
    const ref = await ctx.json(ctx.raw(this.repo, "main", "data/reference.json"));
    if (!Array.isArray(ref?.stations)) throw new Error("reference.json has no stations array");
    const year = new Date().getUTCFullYear();
    const read = (code: string, y: number): Promise<Record<string, number>> =>
      ctx.json(ctx.raw(this.repo, "main", `data/${code}/${y}.json`)).catch((e) => {
        if (String(e).includes("404")) return {};
        throw e;
      });
    const features = await Promise.all(
      ref.stations.map(async (s: any) => {
        // The previous year is only needed in early January.
        const days = { ...(await read(s.code, year - 1)), ...(await read(s.code, year)) };
        const dates = Object.keys(days)
          .filter((d) => typeof days[d] === "number")
          .sort();
        const date = dates.at(-1);
        if (!date || Date.now() - Date.parse(date) > 30 * 86_400_000) return undefined;
        const level = Math.round(days[date] * 100) / 100;
        const weekAgo = days[new Date(Date.parse(date) - 7 * 86_400_000).toISOString().slice(0, 10)];
        return point(num(s.longitude), num(s.latitude), {
          title: `${s.name}, ${s.river}`,
          value: level,
          label: `${level} m`,
          time: date,
          extra: {
            gauge: s.code,
            river: s.river,
            change_7d_m: typeof weekAgo === "number" ? Math.round((days[date] - weekAgo) * 100) / 100 : null,
          },
        });
      }),
    );
    return compact(features);
  },
});
