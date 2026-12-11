import { compact, defineSource, point } from "../lib/define.ts";

interface Slot {
  days: number;
  start: number;
  end: number;
  price: number;
}

export default defineSource({
  id: "tesla-supercharger-prices",
  name: "Tesla Supercharger prices in Europe",
  repo: "ivenkurz/supercharger-price",
  category: "infrastructure",
  theme: "energy",
  description: "Peak price per kWh for Tesla drivers at each European Supercharger, converted to euros.",
  unit: "€/kWh",
  color: "#e82127",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "europe.json"));
    if (!Array.isArray(d.stations)) throw new Error("europe.json has no stations");
    const rates: Record<string, { rate: number }> = d.exchangeRates?.rates ?? {};
    // Prices are stored in millionths of the local currency; rates are "units per EUR".
    const toEur = (micro: number, cur: string): number | undefined => {
      const r = cur === "EUR" ? 1 : rates[cur]?.rate;
      return r ? micro / 1e6 / r : undefined;
    };
    const fmt = (n: number) => n.toFixed(2);
    return compact(
      d.stations.map((s: any) => {
        const slots: Slot[] = s.prices ?? [];
        if (s.pricingStatus !== "available" || slots.length === 0) return undefined;
        const eur = slots.map((p) => toEur(p.price, s.currency)).filter((x): x is number => x !== undefined);
        if (eur.length === 0) return undefined;
        const max = Math.max(...eur);
        const min = Math.min(...eur);
        const nonTesla = (s.pricesNonTesla ?? [])
          .map((p: Slot) => toEur(p.price, s.currency))
          .filter((x: number | undefined): x is number => x !== undefined);
        return point(s.lon, s.lat, {
          title: `Supercharger ${s.name}`,
          value: Math.round(max * 1000) / 1000,
          label: min < max ? `${fmt(min)}–${fmt(max)} €/kWh` : `${fmt(max)} €/kWh`,
          time: s.lastSuccessfulAt ?? undefined,
          extra: {
            stalls: s.stallCount ?? null,
            max_power_kw: s.maxPowerKw ?? null,
            non_tesla_peak_eur: nonTesla.length ? Math.round(Math.max(...nonTesla) * 1000) / 1000 : null,
            open_to_non_teslas: s.openToNonTeslas ?? null,
            local_currency: s.currency,
          },
        });
      }),
    );
  },
});
