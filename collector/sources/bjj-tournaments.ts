import { compact, defineSource, point } from "../lib/define.ts";

/** Venues whose city name alone would match the wrong place. */
const VENUES: [RegExp, { lon: number; lat: number; name: string; cc: string }][] = [
  [/Georgia International Convention Center/, { lon: -84.449, lat: 33.653, name: "College Park (Atlanta)", cc: "US" }],
];

export default defineSource({
  id: "bjj-tournaments",
  name: "Jiu-jitsu tournaments",
  repo: "naifmardine/bjj-event-scraper",
  category: "society",
  theme: "culture",
  description: "Cities hosting upcoming Brazilian jiu-jitsu competitions of the IBJJF, CBJJ and other federations.",
  unit: "upcoming tournaments",
  color: "#c1ff72",
  license: "unspecified",
  async collect(ctx) {
    const events = await ctx.json(ctx.raw(this.repo, "main", "data/events.json"));
    if (!Array.isArray(events)) throw new Error("events.json: not an array");
    const today = new Date().toISOString().slice(0, 10);
    const cities = new Map<string, { lon: number; lat: number; city: string; events: any[] }>();
    for (const e of events) {
      if (!(e.dateISO >= today) || typeof e.location !== "string") continue;
      // "Venue, City" or "City/RS, Brazil".
      const parts = e.location
        .split(",")
        .map((p: string) => p.trim())
        .filter(Boolean);
      const last = parts[parts.length - 1] ?? "";
      const country = ctx.gaz.country(last);
      const raw: string = country && parts.length > 1 ? parts[parts.length - 2] : last;
      const name = raw.split(/\s*[/–]\s*|\s+-\s*|-(?=[A-Z]{2}$)/)[0].trim();
      const place = VENUES.find(([re]) => re.test(e.location))?.[1] ?? ctx.gaz.city(name, country?.iso2);
      if (!place) continue;
      const key = `${place.lon},${place.lat}`;
      const c = cities.get(key) ?? { lon: place.lon, lat: place.lat, city: `${place.name}, ${place.cc}`, events: [] };
      c.events.push(e);
      cities.set(key, c);
    }
    if (cities.size === 0) throw new Error("events.json: no upcoming events with a known city");
    return compact(
      [...cities.values()].map((c) => {
        c.events.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
        const next = c.events[0];
        return point(c.lon, c.lat, {
          title: c.city,
          value: c.events.length,
          label: next.title,
          time: next.dateISO,
          url: next.sourceUrl,
          extra: Object.fromEntries(
            c.events.slice(0, 5).map((ev, i) => [`event_${i + 1}`, `${ev.dateISO} ${ev.title}`]),
          ),
        });
      }),
    );
  },
});
