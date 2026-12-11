import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "russian-equipment-losses",
  name: "Russian military equipment losses (WarSpotting)",
  repo: "lazar-bit/automated-warspotting-scraper",
  category: "society",
  theme: "security",
  description:
    "Where a piece of Russian military equipment, documented as lost in the last 60 days, has been geolocated.",
  color: "#ff8a65",
  license: "MIT (repository); data from WarSpotting.net, no reuse licence published; credit WarSpotting",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "warspotting_losses.csv")));
    if (!rows.length || !("latitude" in rows[0])) throw new Error("warspotting_losses.csv: unexpected columns");
    const since = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows
        .filter((r) => r.date >= since)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((r) =>
          point(r.longitude, r.latitude, {
            title: r.model || r.type,
            label: r.status || undefined,
            time: r.date,
            url: "https://ukr.warspotting.net/",
            extra: {
              type: r.type || null,
              status: r.status || null,
              near: r.nearest_location || null,
              date: r.date,
            },
          }),
        ),
    );
  },
});
