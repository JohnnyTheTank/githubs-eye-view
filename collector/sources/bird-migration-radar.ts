import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "bird-migration-radar",
  name: "Night bird migration (weather radar)",
  repo: "Asensio94/sub-nocte",
  category: "nature",
  theme: "wildlife",
  description: "Density of birds flying over a European weather radar during the latest processed night.",
  unit: "birds per km²",
  color: "#b8ff5c",
  license: "CC0-1.0 data, MIT code",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "master", "data/flows")).filter((f) => /^\d{8}\.csv$/.test(f.name));
    const last = files.at(-1);
    if (!last) throw new Error("sub-nocte: no flow files found");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", last.path)), ",");
    if (!rows[0] || !("vid" in rows[0])) throw new Error("sub-nocte: columns changed");
    return compact(
      rows.map((r) => {
        const density = num(r.vid);
        if (density === undefined || density < 0) return undefined;
        const speed = num(r.speed);
        const heading = num(r.heading);
        return point(r.lon, r.lat, {
          title: `Weather radar ${String(r.radar).toUpperCase()}`,
          value: Math.round(density * 10) / 10,
          label: `${density.toFixed(1)} birds/km²`,
          time: r.night,
          extra: {
            flight_speed_ms: speed === undefined ? null : Math.round(speed * 10) / 10,
            heading_deg: heading === undefined ? null : Math.round(heading),
          },
        });
      }),
    );
  },
});
