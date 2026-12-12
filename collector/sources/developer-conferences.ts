import { compact, defineSource, point } from "../lib/define.ts";

const DAYS_AHEAD = 180;
const MONTHS = "January February March April May June July August September October November December".split(" ");

export default defineSource({
  id: "developer-conferences",
  name: "Upcoming developer conferences",
  repo: "scraly/developers-conferences-agenda",
  category: "society",
  theme: "culture",
  description: "Cities hosting software developer conferences in the next six months.",
  unit: "conferences (6 months)",
  color: "#00f5d4",
  license: "CC BY-NC 4.0, credit: scraly/developers-conferences-agenda; code MIT",
  async collect(ctx) {
    const readme = await ctx.text(ctx.raw(this.repo, "main", "README.md"));
    const today = new Date().toISOString().slice(0, 10);
    const until = new Date(Date.now() + DAYS_AHEAD * 86_400_000).toISOString().slice(0, 10);
    const cities = new Map<
      string,
      { lon: number; lat: number; city: string; events: { day: string; name: string; url: string }[] }
    >();
    let year = 0;
    let month = 0;
    for (const line of readme.split("\n")) {
      const y = /^## (\d{4})/.exec(line);
      if (y) {
        year = Number(y[1]);
        continue;
      }
      const m = /^### (\w+)/.exec(line);
      if (m) {
        month = MONTHS.indexOf(m[1]) + 1;
        continue;
      }
      // "* 14-16: [Name](url) - San Francisco, CA (USA) <a …"
      const e = /^\* (\d{1,2})[^:]*: \[(.+?)\]\((\S+?)\) - ([^<(]+?) \(([^)]+)\)/.exec(line);
      if (!e || !year || !month) continue;
      const day = `${year}-${String(month).padStart(2, "0")}-${e[1].padStart(2, "0")}`;
      if (day < today || day > until) continue;
      const city = e[4].split(",")[0].trim();
      const country = ctx.gaz.country(e[5]);
      const place = ctx.gaz.city(city, country?.iso2);
      if (!place) continue;
      const key = `${place.lon},${place.lat}`;
      const c = cities.get(key) ?? {
        lon: place.lon,
        lat: place.lat,
        city: `${city}, ${country?.name ?? e[5]}`,
        events: [],
      };
      c.events.push({ day, name: e[2], url: e[3] });
      cities.set(key, c);
    }
    if (cities.size === 0) throw new Error("README.md: no upcoming conferences recognised");
    return compact(
      [...cities.values()].map((c) => {
        c.events.sort((a, b) => a.day.localeCompare(b.day));
        const next = c.events[0];
        return point(c.lon, c.lat, {
          title: c.city,
          value: c.events.length,
          label: next.name,
          time: next.day,
          url: next.url,
          extra: Object.fromEntries(c.events.slice(0, 6).map((ev, i) => [`event_${i + 1}`, `${ev.day} ${ev.name}`])),
        });
      }),
    );
  },
});
