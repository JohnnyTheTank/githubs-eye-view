import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Approximate harbour position of each port in the upstream file (public geography). */
const AT: Record<string, [lon: number, lat: number]> = {
  Antwerp: [4.33, 51.28],
  Colombo: [79.84, 6.95],
  Hamburg: [9.94, 53.53],
  Jeddah: [39.16, 21.47],
  Piraeus: [23.62, 37.94],
  Rotterdam: [4.1, 51.95],
  Shanghai: [122.07, 30.62],
  Singapore: [103.76, 1.26],
  "Tanjung Pelepas": [103.55, 1.36],
};

export default defineSource({
  id: "port-calls",
  name: "Daily ship calls at big ports",
  repo: "readingthenarrows/Narrows",
  category: "transport",
  theme: "ships",
  description: "Cargo ships and tankers calling at major container ports on the latest reported day (IMF PortWatch).",
  unit: "port calls per day",
  color: "#e86bff",
  license: "Data under its source's terms (citation required), source: IMF PortWatch; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/clean/portwatch_ports.csv")), ",");
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const old = latest.get(r.port);
      if (!old || r.date > old.date) latest.set(r.port, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const at = AT[r.port];
        if (!at) return undefined;
        const calls = num(r.portcalls);
        return point(at[0], at[1], {
          title: `${r.port}, ${r.country}`,
          value: calls,
          label: `${calls} calls`,
          time: r.date,
          url: "https://portwatch.imf.org",
          extra: {
            container: num(r.portcalls_container) ?? null,
            tanker: num(r.portcalls_tanker) ?? null,
            dry_bulk: num(r.portcalls_dry_bulk) ?? null,
            imports_tonnes: num(r.import) ?? null,
            exports_tonnes: num(r.export) ?? null,
          },
        });
      }),
    );
  },
});
