import type { GeoFeature, SourceContext } from "../lib/define.ts";
import { compact, point } from "../lib/define.ts";

export const FLYWAY_REPO = "Vanshlikestocode/flyway-risk";

const DAY = 86_400_000;

/** H5N1 detections of the last 28 days from the repo's weekly file, one point per US county. */
export async function flywayDetections(ctx: SourceContext, kind: "wild" | "poultry"): Promise<GeoFeature[]> {
  const weeks = await ctx.json<{ week: string; detections: [string, string, string][] }[]>(
    ctx.raw(FLYWAY_REPO, "main", "web/public/data/weeks.json"),
  );
  if (!Array.isArray(weeks) || !weeks.at(-1)?.detections) throw new Error("weeks.json: unexpected format");
  const all = weeks.flatMap((w) => w.detections);
  const latest =
    all
      .map((d) => d[2])
      .sort()
      .at(-1) ?? "";
  const from = new Date(Date.parse(latest) - 27 * DAY).toISOString().slice(0, 10);
  const counties = new Map<string, { n: number; first: string; last: string }>();
  for (const [fips, type, date] of all) {
    if (type !== kind || date < from) continue;
    const c = counties.get(fips) ?? { n: 0, first: date, last: date };
    c.n++;
    if (date < c.first) c.first = date;
    if (date > c.last) c.last = date;
    counties.set(fips, c);
  }
  return compact(
    [...counties].map(([fips, c]) => {
      const county = ctx.gaz.usCounty(fips);
      if (!county) return undefined;
      return point(county.lon, county.lat, {
        title: `${county.name}, ${county.state}`,
        value: c.n,
        label: c.n === 1 ? "1 detection" : `${c.n} detections`,
        time: `${c.last}T12:00:00Z`,
        url: "https://www.aphis.usda.gov/livestock-poultry-disease/avian/avian-influenza",
        extra: { detections: c.n, first: c.first, latest: c.last },
      });
    }),
  );
}
