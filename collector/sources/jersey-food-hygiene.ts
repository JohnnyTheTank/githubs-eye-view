import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "jersey-food-hygiene",
  name: "Food hygiene ratings, Jersey",
  repo: "glitchjsy/opendata-downloads",
  category: "society",
  theme: "health",
  description: "The hygiene rating, from 0 to 5, of a food business on the island of Jersey.",
  unit: "rating out of 5",
  color: "#ffd60a",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "data/eatsafe/eatsafe.csv")));
    if (rows.length < 200 || !("rating" in rows[0]) || !("latitude" in rows[0]))
      throw new Error("eatsafe.csv: unexpected columns");
    return compact(
      rows.map((r) => {
        const rating = num(r.rating);
        const lat = num(r.latitude);
        const lon = num(r.longitude);
        // Some positions were geocoded to namesakes abroad; only those on the island are kept.
        if (rating === undefined || !lat || !lon || lat < 49.15 || lat > 49.28 || lon < -2.27 || lon > -2)
          return undefined;
        const [d, m, y] = r.createdAt.split("/");
        // Street addresses are left out: some small food businesses are run from home.
        return point(lon, lat, {
          title: r.name,
          value: rating,
          label: `${rating} of 5`,
          extra: { rated_on: y ? `${y}-${m}-${d}` : null },
        });
      }),
    );
  },
});
