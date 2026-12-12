import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** EIA status codes for generators that are being built or tested. */
const BUILDING: Record<string, string> = {
  U: "under construction, up to half done",
  V: "under construction, more than half done",
  TS: "built, not yet in commercial operation",
};
const KINDS: [RegExp, string][] = [
  [/Batter/i, "battery"],
  [/Solar/i, "solar"],
  [/Offshore Wind/i, "offshore wind"],
  [/Wind/i, "wind"],
  [/Nuclear/i, "nuclear"],
  [/Natural Gas/i, "gas"],
  [/Hydro|Hydrokinetic|Pumped/i, "hydro"],
  [/Geothermal/i, "geothermal"],
  [/Petroleum/i, "oil"],
];

export default defineSource({
  id: "us-power-plants-under-construction",
  name: "US power plants being built",
  repo: "beingRealFrank/queue-ledger",
  category: "infrastructure",
  theme: "energy",
  description: "A power plant or battery in the United States with at least one unit under construction or in testing.",
  unit: "megawatts being added",
  color: "#7affd4",
  license: "US public domain, source: US Energy Information Administration, Form EIA-860M; code MIT",
  async collect(ctx) {
    // The EIA rows are US government work; the repo's grid-operator queues have their own terms and are not used.
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/latest/eia860m.csv")));
    if (!rows[0]?.queue_id || !("latitude" in rows[0])) throw new Error("eia860m.csv: unexpected columns");

    const plants = new Map<
      string,
      { row: Record<string, string>; mw: number; kinds: Map<string, number>; status: string; online: string }
    >();
    for (const r of rows) {
      const status = BUILDING[r.status?.match(/^\((\w+)\)/)?.[1] ?? ""];
      if (r.record_type !== "planned" || !status) continue;
      const id = r.queue_id.split("-")[0];
      const mw = num(r.mw) ?? 0;
      const kind = KINDS.find(([re]) => re.test(r.technology))?.[1] ?? "other";
      const p = plants.get(id) ?? { row: r, mw: 0, kinds: new Map(), status, online: r.proposed_cod };
      p.mw += mw;
      p.kinds.set(kind, (p.kinds.get(kind) ?? 0) + mw);
      if (r.proposed_cod && (!p.online || r.proposed_cod < p.online)) p.online = r.proposed_cod;
      plants.set(id, p);
    }

    return compact(
      [...plants.values()].map((p) => {
        const kinds = [...p.kinds].sort((a, b) => b[1] - a[1]).map(([k]) => k);
        const mw = Math.round(p.mw * 10) / 10;
        return point(p.row.longitude, p.row.latitude, {
          title: p.row.project_name,
          value: mw,
          label: `${mw} MW of ${kinds.join(" and ")}`,
          url: "https://www.eia.gov/electricity/data/eia860m/",
          extra: {
            technology: kinds.join(", "),
            status: p.status,
            first_unit_due: p.online || null,
            county: p.row.county ? `${p.row.county}, ${p.row.state}` : p.row.state,
            source: "US Energy Information Administration, Form EIA-860M",
          },
        });
      }),
    );
  },
});
