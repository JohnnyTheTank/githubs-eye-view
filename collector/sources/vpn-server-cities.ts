import { defineSource, type GeoFeature, point } from "../lib/define.ts";

// Mullvad has its own layer; providers whose lists name no city add nothing here.
const PROVIDERS = [
  "airvpn",
  "cyberghost",
  "expressvpn",
  "fastestvpn",
  "hidemyass",
  "ipvanish",
  "ivpn",
  "nordvpn",
  "ovpn",
  "privado",
  "privatevpn",
  "protonvpn",
  "purevpn",
  "slickvpn",
  "surfshark",
  "torguard",
  "vpn unlimited",
  "vpnsecure",
];

export default defineSource({
  id: "vpn-server-cities",
  name: "Commercial VPN server cities",
  repo: "qdm12/gluetun-servers",
  category: "infrastructure",
  theme: "internet",
  description:
    "Servers that commercial VPN providers list for a city (some are virtual locations), counted across providers.",
  unit: "servers",
  color: "#5eead4",
  license: "MIT",
  async collect(ctx) {
    const cities = new Map<string, { city: string; country: string; hosts: Map<string, Set<string>> }>();
    let used = 0;
    let newest = 0;
    for (const provider of PROVIDERS) {
      const d = await ctx.json(ctx.raw(this.repo, "main", `pkg/servers/${provider}.json`));
      if (!Array.isArray(d.servers)) throw new Error(`${provider}.json: no servers`);
      // Lists the repo has not refreshed for two months are left out.
      if (!(Date.now() / 1000 - d.timestamp < 60 * 86_400)) continue;
      used++;
      newest = Math.max(newest, d.timestamp);
      for (const s of d.servers) {
        if (!s.city || !s.country) continue;
        const key = `${s.country}|${s.city}`.toLowerCase();
        const c = cities.get(key) ?? { city: s.city, country: s.country, hosts: new Map<string, Set<string>>() };
        const set = c.hosts.get(provider) ?? new Set<string>();
        set.add(s.hostname ?? s.server_name ?? String(s.ips?.[0]));
        c.hosts.set(provider, set);
        cities.set(key, c);
      }
    }
    if (used < 5) throw new Error(`only ${used} provider lists are fresh`);
    const out: GeoFeature[] = [];
    for (const c of cities.values()) {
      const country = ctx.gaz.country(c.country);
      if (!country) continue;
      const at = ctx.gaz.city(c.city, country.iso2);
      if (!at) continue;
      const counts = [...c.hosts].map(([p, h]) => [p, h.size] as const).sort((a, b) => b[1] - a[1]);
      const n = counts.reduce((sum, [, k]) => sum + k, 0);
      const f = point(at.lon, at.lat, {
        title: `VPN servers · ${c.city}, ${country.name}`,
        value: n,
        label: `${n} server${n === 1 ? "" : "s"}`,
        time: new Date(newest * 1000).toISOString(),
        extra: {
          providers: counts.length,
          largest: counts
            .slice(0, 5)
            .map(([p, k]) => `${p} (${k})`)
            .join(", "),
        },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
