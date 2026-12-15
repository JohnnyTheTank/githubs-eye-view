import { compact, defineSource, point } from "../lib/define.ts";

interface TaichungLot {
  id?: string;
  name?: string;
  access?: string;
  district?: string;
  address?: string;
  lat?: number;
  lng?: number;
}

interface TaichungPayload {
  generated_at?: string;
  items?: TaichungLot[];
}

export default defineSource({
  id: "taichung-accessible-parking",
  name: "Accessible parking lots (Taichung)",
  repo: "roseamyclara/parking",
  category: "transport",
  theme: "transit",
  description: "A public parking lot in Taichung, Taiwan offering automatic fee waiver for disability parking permits.",
  color: "#6ab7ff",
  license: "Taichung Parking Management Office open data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<TaichungPayload>(ctx.raw(this.repo, "main", "data/parkings.json"));
    if (!Array.isArray(data.items)) throw new Error("Expected items array in data/parkings.json");
    return compact(
      data.items.map((r) =>
        point(r.lng, r.lat, {
          title: r.name?.trim() || "Parking lot",
          label: [r.district, r.access].filter(Boolean).join(" · ") || undefined,
          time: data.generated_at,
          key: r.id ?? `${r.name}@${r.lng},${r.lat}`,
          extra: {
            district: r.district ?? null,
            address: r.address ?? null,
            access: r.access ?? null,
          },
        }),
      ),
    );
  },
});
