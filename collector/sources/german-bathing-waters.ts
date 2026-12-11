import { compact, defineSource, num, point } from "../lib/define.ts";

/** The official yearly rating, which the authorities write with footnotes after the word. */
const RATINGS: [RegExp, string][] = [
  [/^ausgezeichnet/, "excellent"],
  [/^gut/, "good"],
  [/^ausreichend/, "sufficient"],
  [/^mangelhaft/, "poor"],
];

export default defineSource({
  id: "german-bathing-waters",
  name: "Bathing waters in Germany",
  repo: "wosatex/badegewaesser-deutschland",
  category: "nature",
  theme: "environment",
  description:
    "An official bathing spot in Germany with its water quality rating and the date of the latest sample, from the state health authorities.",
  color: "#38bdf8",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/badestellen.json"));
    if (!Array.isArray(d.stellen)) throw new Error("badestellen.json: no stellen");
    return compact(
      (d.stellen as any[]).map((s) => {
        const rating = RATINGS.find(([re]) => re.test(s.einstufung ?? ""))?.[1];
        return point(s.lon, s.lat, {
          title: s.name,
          label: rating ? `water quality: ${rating}` : undefined,
          url: s.url,
          key: s.id,
          extra: {
            water: s.gewaesser ?? null,
            rating: rating ?? null,
            last_sample: s.probe ?? null,
            water_temperature_c: num(s.messwerte?.temperatur) ?? null,
          },
        });
      }),
    );
  },
});
