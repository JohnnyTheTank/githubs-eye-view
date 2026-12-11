import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-road-traffic",
  name: "Japanese road traffic counts",
  repo: "code4fukui/opentraffic",
  category: "transport",
  theme: "transit",
  description: "Vehicles counted in one day at a permanent traffic counter on a Japanese road (JARTIC).",
  unit: "vehicles per day",
  color: "#ffd166",
  license: "MIT",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "data_processed")).filter((f) => /^\d{8}\.csv$/.test(f.name));
    const last = files.at(-1);
    if (!last) throw new Error("opentraffic: no daily CSV found");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", last.path)), ",");
    if (!rows[0] || !("交通量" in rows[0])) throw new Error("opentraffic: columns changed");
    const day = last.name.replace(/^(\d{4})(\d{2})(\d{2})\.csv$/, "$1-$2-$3");
    return compact(
      rows.map((r) => {
        const total = num(r.交通量);
        if (total === undefined || total <= 0) return undefined;
        return point(r.lng, r.lat, {
          title: `Traffic counter ${r.常時観測点コード}`,
          value: total,
          label: `${total.toLocaleString("en-US")} vehicles`,
          time: day,
          extra: { inbound: num(r["上り・交通量"]) ?? null, outbound: num(r["下り・交通量"]) ?? null },
        });
      }),
    );
  },
});
