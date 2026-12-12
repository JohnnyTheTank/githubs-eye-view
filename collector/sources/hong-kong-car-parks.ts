import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "hong-kong-car-parks",
  name: "Hong Kong car park vacancies",
  repo: "HenryLok0/IT114115-FYP-EaseParkHK",
  category: "transport",
  theme: "transit",
  description: "Free private-car spaces in car parks across Hong Kong, from the government's open parking feed.",
  unit: "free spaces",
  color: "#ff8ad8",
  license:
    "Hong Kong Government open data (attribution required), source: Government of the HKSAR via data.gov.hk; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/data/carparks.json"));
    if (!d.parks) throw new Error("carparks.json: no parks");
    return compact(
      Object.values<any>(d.parks).map((p) => {
        const free =
          typeof p.spaces?.privateCar === "number" && p.spaces.privateCar >= 0 ? p.spaces.privateCar : undefined;
        return point(p.longitude, p.latitude, {
          title: p.name_en || p.name_tc,
          value: free,
          label: free !== undefined ? `${free} free` : String(p.opening_status ?? "").toLowerCase() || undefined,
          time: d.updated_at,
          extra: {
            district: p.district_en ?? null,
            status: p.opening_status ?? null,
            motorcycle_spaces: p.spaces?.motorCycle ?? null,
          },
        });
      }),
    );
  },
});
