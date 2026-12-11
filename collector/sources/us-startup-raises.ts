import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-startup-raises",
  name: "US startup funding filings",
  repo: "DPWonder/fundedthisweek-open-data",
  category: "society",
  theme: "economy",
  description:
    "Money that operating startups in a US city reported raising in SEC Form D filings over the latest filing days.",
  unit: "USD raised",
  color: "#5dff9b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/newly-funded-this-week.json"));
    if (!(Date.now() - Date.parse(d.generatedAt) < 14 * 86_400_000)) throw new Error("filing data is stale");
    const raises: any[] = d.topOperatingRaises;
    if (!raises?.length) throw new Error("no operating raises");
    const places = new Map<
      string,
      { lon: number; lat: number; name: string; usd: number; companies: [string, number][] }
    >();
    for (const r of raises) {
      if (!r.isUS) continue;
      const at = ctx.gaz.city(r.city, "US", r.state) ?? ctx.gaz.usState(r.state);
      if (!at) continue;
      const usd = Number(r.totalAmountSold) || 0;
      const key = `${at.lon},${at.lat}`;
      const p = places.get(key) ?? { lon: at.lon, lat: at.lat, name: at.name, usd: 0, companies: [] };
      p.usd += usd;
      p.companies.push([r.companyName, usd]);
      places.set(key, p);
    }
    return compact(
      [...places.values()].map((p) => {
        const musd = Math.round(p.usd / 1e5) / 10;
        const n = p.companies.length;
        return point(p.lon, p.lat, {
          title: `Startup raises · ${p.name}`,
          value: Math.round(p.usd),
          label: `$${musd}M · ${n} filing${n === 1 ? "" : "s"}`,
          time: d.generatedAt,
          url: "https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=D",
          extra: {
            filings: n,
            window: `${d.windowStart} to ${d.windowEnd}`,
            largest: p.companies
              .sort((a, b) => b[1] - a[1])
              .slice(0, 3)
              .map((c) => c[0])
              .join(", "),
          },
        });
      }),
    );
  },
});
