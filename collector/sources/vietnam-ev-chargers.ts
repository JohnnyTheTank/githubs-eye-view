import { compact, defineSource, point } from "../lib/define.ts";

type Station = {
  name: string;
  lat: number;
  lng: number;
  address?: string | null;
  power_kw?: string | null;
  price?: string | null;
  payment?: string | null;
  vehicle_types?: string[] | null;
  last_updated?: string | null;
  approx?: boolean;
};

/** The upstream directory writes vehicle types in Vietnamese. */
const VEHICLES: Record<string, string> = {
  "Xe máy điện": "scooters",
  "Xe hơi điện": "cars",
  "Ô tô điện": "cars",
};

/** The strongest plug in texts such as "120, 60kW - 7kW". */
const maxKw = (text?: string | null): number | undefined => {
  const all = (text?.match(/\d+(\.\d+)?/g) ?? []).map(Number).filter((n) => n > 0 && n <= 1000);
  return all.length ? Math.max(...all) : undefined;
};

export default defineSource({
  id: "vietnam-ev-chargers",
  name: "Electric vehicle chargers in Vietnam outside VinFast",
  repo: "ntminh611/tramsac-nonvf",
  category: "infrastructure",
  theme: "energy",
  description:
    "A public charging spot in Vietnam for electric cars or scooters that is not part of the VinFast network.",
  unit: "kW",
  color: "#b5e48c",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ generated_at: string; stations: Station[] }>(
      ctx.raw(this.repo, "main", "data/stations.json"),
    );
    if (Date.now() - Date.parse(d.generated_at) > 60 * 86_400_000)
      throw new Error(`stations.json is from ${d.generated_at}`);
    // Left out: entries marked as only roughly placed (some are in the wrong town), and chargers
    // offered at a private home. Phone numbers are not copied.
    const stations = d.stations.filter((s) => !s.approx && !/nhà (mình|riêng)|tư gia/i.test(s.name));
    if (stations.length < 300) throw new Error(`stations.json: only ${stations.length} stations`);
    return compact(
      stations.map((s) => {
        const kw = maxKw(s.power_kw);
        const free = s.payment === "Miễn phí";
        const vehicles = [...new Set((s.vehicle_types ?? []).map((v) => VEHICLES[v] ?? v))].join(" and ");
        const label = [kw ? `${kw} kW` : null, vehicles ? `for ${vehicles}` : null, free ? "free" : null]
          .filter(Boolean)
          .join(", ");
        return point(s.lng, s.lat, {
          title: s.name,
          value: kw,
          label: label || undefined,
          extra: {
            address: s.address ?? null,
            price: free ? "free" : (s.price ?? null),
            entry_updated: s.last_updated ?? null,
          },
        });
      }),
    );
  },
});
