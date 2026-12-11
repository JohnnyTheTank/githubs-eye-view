import { compact, defineSource, num, point } from "../lib/define.ts";

/** The upstream satellite model clips at 102 %; values at the cap say nothing about the real level. */
const CLIP = 101.5;

export default defineSource({
  id: "morocco-dams",
  name: "Dam fill levels in Morocco",
  repo: "Wassim1313/barrages-data",
  category: "nature",
  theme: "weather",
  description:
    "How full a Moroccan dam reservoir is, from official bulletins or, where none exist, a Sentinel-2 satellite estimate.",
  unit: "% full",
  color: "#38bdf8",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json<{ as_of: string; dams: any[] }>(ctx.raw(this.repo, "gh-pages", "latest.json"));
    if (!Array.isArray(data.dams) || !data.dams.length) throw new Error("latest.json: no dams");
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      data.dams.map((d) => {
        const pct = num(d.fill_pct);
        const satellite = d.source === "satellite";
        if (pct === undefined || !d.obs_date || d.obs_date < since) return undefined;
        if (satellite && pct >= CLIP) return undefined;
        return point(d.lon, d.lat, {
          title: `${d.name?.en ?? d.name?.fr} dam`,
          value: pct,
          label: satellite ? `${pct}% (satellite estimate)` : `${pct}%`,
          time: new Date(d.obs_date).toISOString(),
          extra: {
            river: d.river ?? null,
            capacity_mcm: num(d.capacity_mcm) ?? null,
            volume_mcm: num(d.volume_mcm) ?? null,
            basis: satellite ? "satellite estimate" : "official bulletin",
            observed: d.obs_date,
          },
        });
      }),
    );
  },
});
