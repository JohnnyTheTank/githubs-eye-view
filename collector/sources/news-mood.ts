import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "news-mood",
  name: "News mood by country",
  repo: "s-m-a-r-t-ism/Planet.Mood",
  category: "society",
  theme: "security",
  description:
    "The average tone of a country's online news on the latest day (GDELT); bigger dots are less negative, smaller ones gloomier.",
  unit: "GDELT tone (negative = gloomy)",
  color: "#ffd166",
  license: "unspecified",
  async collect(ctx) {
    const latest = await ctx.json(ctx.raw(this.repo, "main", "site/data/latest.json"));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(latest.date ?? "")) throw new Error("latest.json: no date");
    const day = await ctx.json(ctx.raw(this.repo, "main", `site/data/days/${latest.date}.json`));
    if (typeof day.countries !== "object") throw new Error("day file: no countries");
    return compact(
      Object.entries(day.countries).map(([iso2, c]: [string, any]) => {
        const country = ctx.gaz.country(iso2);
        const tone = num(c.t);
        if (!country || tone === undefined) return undefined;
        // h = top headlines [title, url, domain, tone, weight]. The brightest/darkest lists (b, d) are left out:
        // they are mostly local crime and human-interest stories that can name private people.
        const top = Array.isArray(c.h) ? c.h[0] : undefined;
        return point(country.lon, country.lat, {
          title: country.name,
          value: tone,
          label: `tone ${tone.toFixed(2)}`,
          time: latest.date,
          url: Array.isArray(top) ? top[1] : undefined,
          extra: {
            articles: num(c.n) ?? null,
            top_headline: Array.isArray(top) ? String(top[0]).slice(0, 200) : null,
            top_source: Array.isArray(top) ? top[2] : null,
          },
        });
      }),
    );
  },
});
