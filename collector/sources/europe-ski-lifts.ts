import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "europe-ski-lifts",
  name: "Ski lifts running (Europe)",
  repo: "mironiasty/liftradar",
  category: "nature",
  theme: "weather",
  description: "A European ski resort with lifts running at the latest check, sized by how many are open.",
  unit: "open lifts",
  color: "#a5b4fc",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "data", "json/index.json"));
    if (!Array.isArray(d?.resorts)) throw new Error("index.json has no resorts array");
    return compact(
      d.resorts.map((r: any) => {
        const open = num(r.lifts?.open);
        if (!open || r.status === "closed") return undefined;
        const total = num(r.lifts?.total);
        return point(r.location?.lon, r.location?.lat, {
          title: r.name,
          value: open,
          label: total ? `${open} of ${total} lifts open` : `${open} lifts open`,
          time: r.checked_at,
          url: `https://liftradar.eu/resort?id=${r.id}`,
          extra: {
            region: r.region ?? null,
            country: ctx.gaz.country(r.country)?.name ?? r.country,
            snow_mountain_cm: num(r.snow?.mountain_cm) ?? null,
            snow_valley_cm: num(r.snow?.valley_cm) ?? null,
            fresh_snow_cm: num(r.snow?.fresh_cm) ?? null,
            open_slopes_km: num(r.slopes?.open_km) ?? null,
            avalanche_danger: r.avalanche?.danger ?? null,
          },
        });
      }),
    );
  },
});
