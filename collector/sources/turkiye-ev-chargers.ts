import { compact, defineSource, MAX_FEATURES, num, point } from "../lib/define.ts";

/** One station: n = id, a = name, m = brand, o = operator company, d = address, y/x = lat/lon, s = [plug, kW, count][] */
interface Station {
  n: number;
  a: string;
  m?: string;
  o?: string;
  d?: string;
  y: number;
  x: number;
  s?: [string, number, number][];
}

export default defineSource({
  id: "turkiye-ev-chargers",
  name: "EV chargers in Türkiye",
  repo: "Albaylar/chargemap-epdk-data",
  category: "infrastructure",
  theme: "energy",
  description:
    "A public electric-vehicle charging station licensed by Türkiye's energy regulator EPDK; bigger dots charge faster.",
  unit: "kW (fastest plug)",
  color: "#38e8c6",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ stations: Station[] }>(ctx.raw(this.repo, "main", "data/epdk_stations.json"));
    if (!Array.isArray(d.stations)) throw new Error("epdk_stations.json: no stations array");
    const rows = d.stations.map((s) => {
      const plugs = s.s ?? [];
      const maxKw = Math.max(0, ...plugs.map((p) => num(p[1]) ?? 0));
      const count = plugs.reduce((acc, p) => acc + (num(p[2]) ?? 0), 0);
      return { s, maxKw, count, dc: plugs.some((p) => String(p[0]).startsWith("DC")) };
    });
    // More stations than the feature cap: keep the fastest ones first.
    rows.sort((a, b) => b.maxKw - a.maxKw);
    return compact(
      rows.slice(0, MAX_FEATURES).map(({ s, maxKw, count, dc }) =>
        point(s.x, s.y, {
          title: s.a || "Charging station",
          value: maxKw || undefined,
          label: maxKw ? `${maxKw} kW` : undefined,
          extra: {
            brand: s.m ?? null,
            operator: s.o ?? null,
            address: s.d ?? null,
            connectors: count,
            dc_fast: dc,
          },
        }),
      ),
    );
  },
});
