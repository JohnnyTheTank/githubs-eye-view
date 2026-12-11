import { defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "tor-relays-by-country",
  name: "Tor relays per country",
  repo: "ipanalytics/Tor-Radar",
  category: "infrastructure",
  theme: "internet",
  description: "Number of running Tor relays hosted in a country, with their exits and advertised bandwidth.",
  unit: "relays",
  color: "#9d4edd",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/current/network.json"), { maxBytes: 60_000_000 });
    if (!Array.isArray(d?.relays)) throw new Error("network.json: no relays array");
    const agg = new Map<string, { n: number; exits: number; guards: number; bw: number }>();
    for (const r of d.relays) {
      const cc = String(r.country ?? "").toUpperCase();
      if (!cc) continue;
      const a = agg.get(cc) ?? { n: 0, exits: 0, guards: 0, bw: 0 };
      a.n++;
      const flags: string[] = Array.isArray(r.flags) ? r.flags : [];
      if (flags.includes("Exit") || r.role === "exit" || r.isExit) a.exits++;
      if (flags.includes("Guard") || r.role === "guard" || r.isGuard) a.guards++;
      a.bw += Number(r.bandwidth) || 0;
      agg.set(cc, a);
    }
    const out: GeoFeature[] = [];
    for (const [cc, a] of agg) {
      const c = ctx.gaz.country(cc);
      if (!c) continue;
      const f = point(c.lon, c.lat, {
        title: c.name,
        value: a.n,
        label: `${a.n} relays`,
        time: d.generatedAt,
        extra: { exits: a.exits, guards: a.guards, bandwidth_mbit_s: Math.round((a.bw * 8) / 1e6) },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
