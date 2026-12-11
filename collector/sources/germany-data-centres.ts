import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "germany-data-centres",
  name: "New data centres in Germany",
  repo: "okfde/datacenters-map",
  category: "infrastructure",
  theme: "internet",
  description: "A planned, building or recently opened data centre in Germany, with its power capacity where known.",
  unit: "MW",
  color: "#ff66d9",
  // Stated in the header of the data file (datacenters.csv), from the Data Center Database by Leitmotiv.
  license: "CC-BY-NC-SA-4.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/datacenters.geojson"));
    if (!Array.isArray(d?.features)) throw new Error("datacenters.geojson: no features");
    if (!(Date.now() - Date.parse(d.fetched_at) < 60 * 86_400_000)) throw new Error(`stale: ${d.fetched_at}`);
    return compact(
      d.features.map((f: any) => {
        const p = f.properties;
        const a = p.source_attributes ?? {};
        const kw = num(p.size_power_kw);
        const mw = kw === undefined ? undefined : Math.round(kw / 100) / 10;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p.name,
          value: mw,
          label: mw === undefined ? undefined : `${mw} MW`,
          time: d.fetched_at,
          url: "https://okfde.github.io/datacenters-map/",
          extra: {
            city: a.city ?? null,
            operator: a.operator_name || null,
            type: p.data_center_type ?? null,
            planned_opening: a.planned_commission_date || null,
            local_protest: p.has_protest ? "yes" : "no",
            data: "Data Center Database (Leitmotiv), CC BY-NC-SA 4.0",
          },
        });
      }),
    );
  },
});
