import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "mullvad-vpn-relays",
  name: "Mullvad VPN servers",
  repo: "thecatontheceiling/mullvadtracking",
  category: "infrastructure",
  theme: "internet",
  description: "Active Mullvad VPN servers, counted per city.",
  unit: "servers",
  color: "#ffd166",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/servers.json"));
    if (!Array.isArray(list) || !list.length) throw new Error("servers.json: empty");
    const cities = new Map<string, { city: string; country: string; cc: string; n: number; owned: number }>();
    for (const s of list) {
      if (!s.active) continue;
      const key = `${s.country_code}|${s.city_code}`;
      const c = cities.get(key) ?? { city: s.city_name, country: s.country_name, cc: s.country_code, n: 0, owned: 0 };
      c.n++;
      if (s.owned) c.owned++;
      cities.set(key, c);
    }
    return compact(
      [...cities.values()].map((c) => {
        // US cities are written "Atlanta, GA".
        const [name, state] = c.city.split(",").map((p) => p.trim());
        const at = ctx.gaz.city(name, c.cc, state) ?? ctx.gaz.country(c.cc);
        if (!at) return undefined;
        return point(at.lon, at.lat, {
          title: `Mullvad VPN · ${c.city}, ${c.country}`,
          value: c.n,
          label: `${c.n} servers`,
          url: "https://mullvad.net/en/servers",
          extra: { owned_by_mullvad: c.owned, rented: c.n - c.owned },
        });
      }),
    );
  },
});
