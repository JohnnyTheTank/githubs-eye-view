import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "tor-relays",
  name: "Tor relays by country",
  repo: "socketz/tor-exit-nodes",
  category: "infrastructure",
  theme: "internet",
  description: "Number of running Tor relays hosted in each country, and how many of them are exit nodes.",
  unit: "relays",
  color: "#b45cff",
  license: "CC0, source: the Tor Project (credit requested); code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "tor_relays.csv")));
    if (!rows.length || !("country" in rows[0])) throw new Error("unexpected tor_relays.csv");
    const by = new Map<string, { relays: number; exits: number; asns: Map<string, number> }>();
    for (const r of rows) {
      const cc = r.country?.trim().toUpperCase();
      if (!cc) continue;
      const g = by.get(cc) ?? { relays: 0, exits: 0, asns: new Map() };
      g.relays++;
      if (r.exit_addresses?.trim()) g.exits++;
      if (r.as_name) g.asns.set(r.as_name, (g.asns.get(r.as_name) ?? 0) + 1);
      by.set(cc, g);
    }
    const out: (GeoFeature | undefined)[] = [];
    for (const [cc, g] of by) {
      const c = ctx.gaz.country(cc);
      if (!c) continue;
      const top = [...g.asns.entries()].sort((a, b) => b[1] - a[1])[0];
      out.push(
        point(c.lon, c.lat, {
          title: c.name,
          value: g.relays,
          label: `${g.relays} relays · ${g.exits} exits`,
          extra: { exit_nodes: g.exits, top_network: top ? `${top[0]} (${top[1]})` : null },
        }),
      );
    }
    return compact(out);
  },
});
