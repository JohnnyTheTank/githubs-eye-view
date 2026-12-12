import { gunzipSync } from "node:zlib";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-county-power-outages",
  name: "US power cuts by county (ODIN)",
  repo: "metacog-osint/blackout",
  category: "infrastructure",
  theme: "energy",
  description:
    "A US county with customers without power in the latest reading of ODIN, the outage data that many utilities share.",
  unit: "customers affected",
  color: "#fff04d",
  license:
    "No data licence stated, source: ODIN (Oak Ridge National Laboratory for the US Department of Energy) and the reporting utilities; code AGPL-3.0",
  async collect(ctx) {
    // One file per UTC day; older days are gzipped.
    const newest = (await ctx.listDir(this.repo, "main", "history/odin")).at(-1);
    if (!newest) throw new Error("history/odin: no files");
    const bytes = await ctx.bytes(ctx.raw(this.repo, "main", newest.path));
    const text = (newest.name.endsWith(".gz") ? gunzipSync(bytes) : Buffer.from(bytes)).toString("utf8");
    const rows = text
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const readAt = rows.reduce((m, r) => (r.kind === "run" && r.read_at > m ? r.read_at : m), "");
    if (!(Date.parse(readAt) >= Date.now() - 2 * 86_400_000)) return [];
    return compact(
      rows.map((r) => {
        if (r.kind !== "county" || r.read_at !== readAt || !(r.meters > 0)) return undefined;
        const county = ctx.gaz.usCounty(r.fips);
        if (!county) return undefined;
        return point(county.lon, county.lat, {
          title: `${county.name}, ${r.state}`,
          value: r.meters,
          label: `${r.meters} customer${r.meters === 1 ? "" : "s"}`,
          time: readAt,
          key: r.fips,
          extra: { utilities: (r.utilities ?? []).map((u: string[]) => u[0]).join(", ") },
        });
      }),
    );
  },
});
