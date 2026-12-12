import { compact, defineSource, point } from "../lib/define.ts";

/** Protest share of a country's news this week against its own usual share. */
const MIN_RATIO = 1.5;

export default defineSource({
  id: "protest-reporting-surges",
  name: "Unusual protest reporting",
  repo: "metacog-osint/temper",
  category: "society",
  theme: "security",
  description:
    "A country where the share of news about protests in the past week is at least 1.5 times what is usual for it (GDELT counts), at the position the publisher gives.",
  unit: "articles in 7 days",
  color: "#ff5ecb",
  license:
    "Free use with citation: this product uses data from the GDELT Project, https://www.gdeltproject.org/; code AGPL-3.0",
  async collect(ctx) {
    const state = await ctx.json(ctx.raw(this.repo, "main", "history/state.json"));
    if (!state.open || typeof state.open !== "object") throw new Error("state.json has no open items");
    return compact(
      Object.values(state.open as Record<string, any>).map((ev) => {
        const p = ev.item?.properties;
        if (!p?.protest || !(p.tier === "anomaly" || p.protest.share_ratio >= MIN_RATIO)) return undefined;
        const [lon, lat] = ev.item.geometry?.coordinates ?? [];
        const c = ctx.gaz.country(p.countries?.[0]);
        return point(lon, lat, {
          title: `Protest reporting above usual: ${c?.name ?? p.countries?.[0] ?? "unknown"}`,
          value: p.protest.protest_articles_7d,
          label: `${p.protest.protest_articles_7d} articles in 7 days`,
          time: p.data_as_of,
          url: "https://github.com/metacog-osint/temper",
          key: p.countries?.[0] ?? p.id,
          extra: {
            times_usual_share: typeof p.protest.share_ratio === "number" ? p.protest.share_ratio : null,
            places: (p.protest.places ?? [])
              .map((x: any) => String(x.name).split(",")[0])
              .slice(0, 4)
              .join(", "),
          },
        });
      }),
    );
  },
});
