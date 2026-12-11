import { compact, defineSource, num, point } from "../lib/define.ts";

type Club = { id: string; city: string; url: string; latitude: number; longitude: number };
type Prices = Record<string, Record<string, { unleaded?: number; premium?: number; diesel?: number }>>;

export default defineSource({
  id: "sams-club-gas-prices",
  name: "Sam's Club gas prices (US)",
  repo: "satyakibanik/gas-price-tracker",
  category: "society",
  theme: "economy",
  description: "A Sam's Club fuel station in the United States with its latest price for regular unleaded.",
  unit: "$ per gallon",
  color: "#ff9f1c",
  license: "MIT",
  async collect(ctx) {
    const [clubs, prices] = await Promise.all([
      ctx.json<Club[]>(ctx.raw(this.repo, "main", "dist/locations.json")),
      ctx.json<Prices>(ctx.raw(this.repo, "main", "dist/prices.json")),
    ]);
    if (!Array.isArray(clubs)) throw new Error("locations.json: not an array");
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      clubs.map((c) => {
        const days = Object.keys(prices[c.id] ?? {}).sort();
        const day = days.at(-1);
        if (!day || day < cutoff) return undefined;
        const p = prices[c.id][day];
        // Prices are stored in tenths of a cent.
        const unleaded = num(p.unleaded);
        if (unleaded === undefined) return undefined;
        const usd = (v: number | undefined) => (v === undefined ? null : v / 1000);
        return point(c.longitude, c.latitude, {
          title: `Sam's Club ${c.city}`,
          value: unleaded / 1000,
          label: `$${(unleaded / 1000).toFixed(3)}`,
          time: `${day}T12:00:00Z`,
          url: c.url,
          key: c.id,
          extra: { premium_usd: usd(num(p.premium)), diesel_usd: usd(num(p.diesel)) },
        });
      }),
    );
  },
});
