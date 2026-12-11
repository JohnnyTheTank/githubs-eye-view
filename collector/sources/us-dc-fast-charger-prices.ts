import { compact, defineSource, MAX_FEATURES, point } from "../lib/define.ts";

export default defineSource({
  id: "us-dc-fast-charger-prices",
  name: "US fast-charger prices",
  repo: "mjyousse/ev-price-feed",
  category: "infrastructure",
  theme: "energy",
  description: "Guest price per kWh at DC fast-charging stations across the US, where the network publishes one.",
  unit: "$/kWh",
  color: "#39ff14",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/dcfc/details.json"));
    if (!d.details || typeof d.details !== "object") throw new Error("details.json has no details");
    const list: any[] = Object.values(d.details);
    // Keep stations with a published guest price; newest checks first so the cap drops the stalest.
    const priced = list
      .filter((s) => typeof s.guest?.per_kwh === "number")
      .sort((a, b) => String(b.fetched_on).localeCompare(String(a.fetched_on)))
      .slice(0, MAX_FEATURES);
    return compact(
      priced.map((s) => {
        const g = s.guest;
        const p = s.place ?? {};
        const tod: any[] = g.time_of_day ?? [];
        const kwh = tod.map((t) => t.price_per_kwh).filter((x) => typeof x === "number");
        const min = kwh.length ? Math.min(...kwh, g.per_kwh) : g.per_kwh;
        const max = kwh.length ? Math.max(...kwh, g.per_kwh) : g.per_kwh;
        return point(s.lon, s.lat, {
          title: p.name ? `${p.name} (${s.network})` : s.network,
          value: g.per_kwh,
          label: min < max ? `$${min.toFixed(2)}–${max.toFixed(2)}/kWh` : `$${g.per_kwh.toFixed(2)}/kWh`,
          time: s.fetched_on ? `${s.fetched_on}T00:00:00Z` : undefined,
          extra: {
            network: s.network ?? null,
            city: p.city && p.state ? `${p.city}, ${p.state}` : null,
            stalls: p.stalls ?? null,
            max_kw: p.max_kw ?? null,
            session_fee: g.session_fee ?? null,
            idle_fee: typeof g.idle_fee === "number" ? g.idle_fee : null,
            price_source: s.source ?? null,
          },
        });
      }),
    );
  },
});
