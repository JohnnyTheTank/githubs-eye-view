/** Counts job ads per city. Used by the job-ad sources. */
import { type GeoFeature, point } from "../lib/define.ts";
import type { City } from "../lib/gazetteer.ts";

export function jobsPerCity(
  ads: { city: City | undefined; employer?: string }[],
  props: { url: string; time?: string; noun: string },
): GeoFeature[] {
  const cities = new Map<string, { city: City; n: number; employers: Map<string, number> }>();
  for (const ad of ads) {
    if (!ad.city) continue;
    const key = `${ad.city.name}|${ad.city.lat}|${ad.city.lon}`;
    const c = cities.get(key) ?? { city: ad.city, n: 0, employers: new Map<string, number>() };
    c.n++;
    if (ad.employer) c.employers.set(ad.employer, (c.employers.get(ad.employer) ?? 0) + 1);
    cities.set(key, c);
  }
  const out: GeoFeature[] = [];
  for (const c of cities.values()) {
    // Only employers with several ads: a one-off advertiser may be a private person.
    const top = [...c.employers]
      .filter(([, n]) => n >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const f = point(c.city.lon, c.city.lat, {
      title: c.city.name,
      value: c.n,
      label: `${c.n} ${props.noun}${c.n === 1 ? "" : "s"}`,
      time: props.time,
      url: props.url,
      extra: { top_employers: top.map(([name, n]) => `${name} (${n})`).join(", ") || null },
    });
    if (f) out.push(f);
  }
  return out;
}
