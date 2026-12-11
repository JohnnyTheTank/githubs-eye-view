import { gunzipSync } from "node:zlib";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DIR = "raw/ntpc-youbike2";

export default defineSource({
  id: "new-taipei-youbike",
  name: "YouBike stations (New Taipei)",
  repo: "chen941008/ntpc-youbike-backup",
  category: "transport",
  theme: "transit",
  description: "A YouBike 2.0 dock in New Taipei City with the number of bikes available right now.",
  unit: "bikes available",
  color: "#9be15d",
  license: "unspecified",
  async collect(ctx) {
    // One gzipped snapshot every five minutes, in a folder per UTC day; just after midnight today's may be empty.
    let latest: string | undefined;
    for (const daysAgo of [0, 1, 2]) {
      const day = new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10).replaceAll("-", "/");
      try {
        const files = await ctx.listDir(this.repo, "main", `${DIR}/${day}`);
        latest = files.filter((f) => f.name.endsWith(".json.gz")).at(-1)?.path;
      } catch (e) {
        if (!String(e).includes("HTTP 404")) throw e;
      }
      if (latest) break;
    }
    if (!latest) throw new Error("no snapshot in the last three days");
    const bytes = await ctx.bytes(ctx.raw(this.repo, "main", latest));
    const rows = JSON.parse(gunzipSync(bytes).toString("utf8")).raw_response;
    if (!Array.isArray(rows)) throw new Error("snapshot has no raw_response array");
    return compact(
      rows.map((r: any) => {
        if (r.act !== "1") return undefined;
        const bikes = num(r.sbi_quantity);
        // "20261210T170403", local time (UTC+8).
        const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(r.mday ?? "");
        return point(r.lng, r.lat, {
          title: `${r.snaen || r.sna} (New Taipei)`.replace(/^YouBike2\.0_/, ""),
          value: bikes,
          label: bikes === undefined ? undefined : `${bikes} bike${bikes === 1 ? "" : "s"}`,
          time: m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+08:00`).toISOString() : undefined,
          extra: {
            district: r.sareaen || r.sarea || null,
            docks_free: num(r.bemp) ?? null,
            capacity: num(r.tot_quantity) ?? null,
            e_bikes: num(r.eyb_quantity) ?? null,
          },
        });
      }),
    );
  },
});
