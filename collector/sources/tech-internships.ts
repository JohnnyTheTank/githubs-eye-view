import { compact, defineSource, point } from "../lib/define.ts";
import type { Gazetteer, Place } from "../lib/gazetteer.ts";

const US = /^(US|USA|U\.S\.A?\.?|United States( of America)?)$/i;

/** Job boards write places in many ways; most are American, so read state codes before guessing a country. */
function locate(gaz: Gazetteer, text: string): Place | undefined {
  const s = text
    .replace(/\(.*?\)/g, "")
    .replaceAll(" - ", ", ")
    .trim();
  if (!s || /remote/i.test(s)) return undefined;
  let us = false;
  const coded = /^US-([A-Z]{2})-([^-]+)/.exec(s);
  let parts = coded
    ? [coded[2].trim(), coded[1]]
    : s
        .replace(/^USA? (?=\S)/, "US, ")
        .replace(/ United States( of America)?$/i, ", US")
        .split(",")
        .map((p) => p.trim())
        .filter((p) => {
          if (US.test(p)) us = true;
          return p && !US.test(p);
        });
  if (coded) us = true;
  if (!parts.length) return us ? gaz.country("US") : undefined;
  // "LA Bossier City" and "San Mateo CA" carry the state code without a comma.
  if (parts.length === 1) {
    const lead = us ? /^([A-Z]{2}) (.+)$/.exec(parts[0]) : null;
    const tail = /^(.+) ([A-Z]{2})$/.exec(parts[0]);
    if (lead && gaz.usState(lead[1])) parts = [lead[2], lead[1]];
    else if (tail && gaz.usState(tail[2])) parts = [tail[1], tail[2]];
  }
  let at = -1;
  for (let i = parts.length - 1; i >= 0 && at < 0; i--) if (gaz.usState(parts[i])) at = i;
  const state = at >= 0 ? gaz.usState(parts[at]) : undefined;
  if (state) {
    const name = parts[at === 0 ? 1 : 0];
    if (!name) return state;
    const city = gaz.city(name, "US", state.abbr);
    return city?.admin1 === state.abbr ? city : state;
  }
  return us ? (gaz.city(parts[0], "US") ?? gaz.country("US")) : gaz.place(parts.join(", "));
}

export default defineSource({
  id: "tech-internships",
  name: "Open tech internships",
  repo: "zshah101/Automated-List-Of-Summer-2027-and-Fall-2026-Tech-Internships",
  category: "society",
  theme: "economy",
  description: "Open software and hardware internships from company job boards, counted by city.",
  unit: "internships",
  color: "#7df9ff",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/api/jobs.json"));
    if (!Array.isArray(d.jobs)) throw new Error("jobs.json: no jobs");
    if (!(Date.now() - Date.parse(d.generated_at) < 14 * 86_400_000)) throw new Error("jobs.json is stale");
    const places = new Map<
      string,
      { lon: number; lat: number; name: string; n: number; companies: Set<string>; sponsoring: number }
    >();
    for (const j of d.jobs) {
      // Several locations are separated by ";" or "|"; the first one counts.
      const first = String(j.location ?? "").split(/[;|•]| and /)[0];
      const p = locate(ctx.gaz, first);
      if (!p) continue;
      const key = `${p.lon},${p.lat}`;
      const e = places.get(key) ?? { lon: p.lon, lat: p.lat, name: p.name, n: 0, companies: new Set(), sponsoring: 0 };
      e.n++;
      e.companies.add(j.company);
      if (j.sponsorship === "offers") e.sponsoring++;
      places.set(key, e);
    }
    return compact(
      [...places.values()].map((e) =>
        point(e.lon, e.lat, {
          title: `Tech internships · ${e.name}`,
          value: e.n,
          label: `${e.n} open`,
          time: d.generated_at,
          url: `https://github.com/${this.repo}`,
          extra: {
            companies: [...e.companies].slice(0, 5).join(", "),
            company_count: e.companies.size,
            offering_visa_sponsorship: e.sponsoring,
          },
        }),
      ),
    );
  },
});
