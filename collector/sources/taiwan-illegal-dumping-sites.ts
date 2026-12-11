import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const KINDS: Record<string, string> = {
  一般事廢: "general industrial waste",
  有害事廢: "hazardous industrial waste",
  一般含有害事廢: "general and hazardous industrial waste",
};

export default defineSource({
  id: "taiwan-illegal-dumping-sites",
  name: "Illegal waste dumps in Taiwan",
  repo: "kiang/geoser.moenv.gov.tw",
  category: "nature",
  theme: "environment",
  description: "A site with illegally dumped industrial waste that Taiwan's Environment Ministry keeps inspecting.",
  color: "#c6e032",
  license: "unspecified",
  async collect(ctx) {
    const geo = await ctx.json(ctx.raw(this.repo, "master", "docs/json/points.json"));
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "docs/csv/points.csv")));
    if (!rows.length || !("廢棄物種類" in rows[0])) throw new Error("points.csv: unexpected header");
    const byId = new Map(rows.map((r) => [String(r.id), r]));
    // Addresses, parcel numbers and the inspectors' free-text notes are left out.
    return compact(
      geo.features.map((f: any) => {
        const r = byId.get(String(f.properties.id));
        if (!r) return undefined;
        const kind = KINDS[r.廢棄物種類] ?? r.廢棄物種類;
        const [lon, lat] = f.geometry.coordinates;
        return point(lon, lat, {
          title: `Dump site in ${r.行政區}, ${r.縣市}`,
          label: kind,
          time: /^\d{4}-\d{2}-\d{2}$/.test(r.最後更新日) ? `${r.最後更新日}T00:00:00+08:00` : undefined,
          extra: { waste: kind, last_inspection: r.最後更新日 || null },
        });
      }),
    );
  },
});
