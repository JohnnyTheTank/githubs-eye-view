import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "finland-radiation",
  name: "Radiation monitors (Finland)",
  repo: "StukFi/stukfi.github.io",
  category: "nature",
  theme: "environment",
  description: "The latest outdoor radiation dose rate measured by a station of the Finnish radiation authority.",
  unit: "µSv/h",
  color: "#e879f9",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const base = (path: string) => ctx.raw(this.repo, "master", `data/dose_rates/${path}`);
    // metadata.json lists the 10-minute data sets per day, in no particular order.
    const meta = await ctx.json(base("metadata.json"));
    const days: any[] = meta?.available_data ?? [];
    const day = days.reduce((a, b) => (a && a.date > b.date ? a : b), undefined);
    if (!day?.times?.length) throw new Error("metadata.json: no data sets");
    const time = [...day.times].sort().at(-1);
    const d = await ctx.json(base(`datasets/${day.date}T${time}.json`));
    if (!Array.isArray(d?.features)) throw new Error("data set: no features");
    return compact(
      d.features.map((f: any) => {
        const value = num(f.properties?.doseRate);
        if (value === undefined || value <= 0) return undefined;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: f.properties.site,
          value,
          label: `${value} µSv/h`,
          time: f.properties.timestamp,
          url: "https://stukfi.github.io/",
        });
      }),
    );
  },
});
