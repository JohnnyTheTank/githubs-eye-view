import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "open-proxies",
  name: "Open proxy servers",
  repo: "monosans/proxy-list",
  category: "infrastructure",
  theme: "internet",
  description:
    "Publicly reachable HTTP and SOCKS proxies that passed the latest check, counted per city of their exit address.",
  unit: "proxies",
  color: "#7cfc98",
  license:
    "Proxy list MIT; locations CC BY-SA 4.0: this product includes GeoLite Data created by MaxMind, available from https://www.maxmind.com",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "proxies.json"));
    if (!Array.isArray(list) || !list.length) throw new Error("proxies.json: empty");
    const places = new Map<
      string,
      { lon: number; lat: number; name: string; country: string; n: number; protocols: Map<string, number> }
    >();
    // Addresses are deliberately not kept, only counts per place.
    for (const p of list) {
      const g = p.geolocation;
      const lat = g?.location?.latitude;
      const lon = g?.location?.longitude;
      if (lat === undefined || lon === undefined) continue;
      const country: string = g.country?.names?.en ?? "";
      const city: string | undefined = g.city?.names?.en;
      const key = `${country}|${city ?? ""}`;
      const e = places.get(key) ?? { lon, lat, name: city ?? country, country, n: 0, protocols: new Map() };
      e.n++;
      e.protocols.set(p.protocol, (e.protocols.get(p.protocol) ?? 0) + 1);
      places.set(key, e);
    }
    return compact(
      [...places.values()].map((e) =>
        point(e.lon, e.lat, {
          title: `Open proxies · ${e.name}`,
          value: e.n,
          label: `${e.n} proxies`,
          url: `https://github.com/${this.repo}`,
          extra: { country: e.country, ...Object.fromEntries(e.protocols) },
        }),
      ),
    );
  },
});
