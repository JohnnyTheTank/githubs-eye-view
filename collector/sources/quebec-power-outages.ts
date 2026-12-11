import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "quebec-power-outages",
  name: "Power outages in Québec",
  repo: "hdoyle21/hydro_qc",
  category: "infrastructure",
  theme: "energy",
  description: "A power outage or interruption in the latest snapshot of Hydro-Québec's outage map.",
  unit: "customers without power",
  color: "#ffd23f",
  license: "unspecified",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "data/outages")).filter((f) => f.name.endsWith(".csv"));
    const file = files.at(-1);
    if (!file) throw new Error("no outage files");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", file.path)));
    if (!rows.length || !("customers_affected" in rows[0])) throw new Error("unexpected outage CSV");
    // A day file appends every pull; keep only the latest one.
    const last =
      rows
        .map((r) => r.pulled_at)
        .sort()
        .at(-1) ?? "";
    const pulled = new Date(`${last.replace(" ", "T")}Z`);
    if (Date.now() - pulled.getTime() > 14 * 86_400_000) throw new Error(`stale: last pull ${last}`);
    return compact(
      rows
        .filter((r) => r.pulled_at === last)
        .map((r) => {
          const n = num(r.customers_affected);
          // About 1 km of precision: a one-customer outage must not point at a home.
          return point(Number(r.longitude).toFixed(2), Number(r.latitude).toFixed(2), {
            title: `${r.type || "Outage"} · ${r.cause && r.cause !== "NA" ? r.cause : "cause unknown"}`,
            value: n,
            label: n !== undefined ? `${n} customers` : undefined,
            time: pulled.toISOString(),
            url: "https://pannes.hydroquebec.com/pannes/bilan-interruptions-service/",
            extra: pick({ ...r, started_local: r.start_time }, ["status", "started_local", "estimated_end_time"]),
          });
        }),
    );
  },
});
