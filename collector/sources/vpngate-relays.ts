import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "vpngate-relays",
  name: "VPN Gate volunteer relays",
  repo: "GeorgeXie2333/vpngate-list-mirror",
  category: "infrastructure",
  theme: "internet",
  description:
    "Free volunteer-run VPN servers listed by VPN Gate (University of Tsukuba) right now, counted per country.",
  unit: "servers",
  color: "#2ee6d6",
  license: "Data belongs to the VPN Gate Academic Experiment and its participating operators; code MIT",
  async collect(ctx) {
    const latest = await ctx.json(ctx.raw(this.repo, "main", "latest.json"));
    if (!(Date.now() - Date.parse(latest.fetched_at) < 14 * 86_400_000)) throw new Error("vpngate mirror is stale");
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/servers.json"));
    if (!Array.isArray(d.servers)) throw new Error("servers.json: no servers");
    const byCountry = new Map<string, { n: number; sessions: number; speed: number }>();
    // Only totals: the individual hosts are volunteers' own computers.
    for (const s of d.servers) {
      const e = byCountry.get(s.country_code) ?? { n: 0, sessions: 0, speed: 0 };
      e.n++;
      e.sessions += s.num_vpn_sessions ?? 0;
      e.speed += s.speed_bps ?? 0;
      byCountry.set(s.country_code, e);
    }
    return compact(
      [...byCountry].map(([cc, e]) => {
        const c = ctx.gaz.country(cc);
        if (!c) return undefined;
        return point(c.lon, c.lat, {
          title: `VPN Gate relays · ${c.name}`,
          value: e.n,
          label: `${e.n} servers`,
          time: latest.fetched_at,
          url: "https://www.vpngate.net/",
          extra: { active_sessions: e.sessions, average_line_mbps: Math.round(e.speed / e.n / 1e6) },
        });
      }),
    );
  },
});
