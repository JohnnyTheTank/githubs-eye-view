import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const BACK_DAYS = 30;

export default defineSource({
  id: "dresden-assemblies",
  name: "Demonstrations and vigils in Dresden",
  repo: "kiliankoe/versammlungen-in-dresden",
  category: "society",
  theme: "security",
  description:
    "A square or street in Dresden with public assemblies registered with the city, from the past 30 days onwards.",
  unit: "assemblies",
  color: "#ffadad",
  license: "MIT",
  async collect(ctx) {
    // The CSV keeps every version of every entry; the last one wins.
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "assemblies.csv")), ",");
    if (!rows.length || !("location" in rows[0])) throw new Error("assemblies.csv: unexpected header");
    const places: Record<string, { lat: number; lng: number }> = await ctx.json(
      ctx.raw(this.repo, "main", "locations.json"),
    );
    const known = new Map(Object.entries(places).map(([k, v]) => [k.trim(), v]));
    const events = new Map<string, Record<string, string>>();
    for (const r of rows) events.set(`${r.date}|${r.topic}|${r.location}|${r.start}`, r);
    const now = Date.now();
    const from = new Date(now - BACK_DAYS * 86_400_000).toISOString().slice(0, 10);
    const today = new Date(now).toISOString().slice(0, 10);
    const spots = new Map<string, Record<string, string>[]>();
    // Organisers are never read: many are private persons.
    for (const e of events.values()) {
      if (e.date < from || e.status === "abgemeldet") continue;
      const place = [e.location, e.start].map((s) => (s ?? "").trim()).find((s) => known.has(s));
      if (!place) continue;
      spots.set(place, [...(spots.get(place) ?? []), e]);
    }
    return compact(
      [...spots].map(([place, list]) => {
        list.sort((a, b) => a.date.localeCompare(b.date));
        const next = list.find((e) => e.date >= today);
        const shown = next ?? list[list.length - 1];
        const at = known.get(place);
        return point(at?.lng, at?.lat, {
          title: place,
          value: list.length,
          label: `${list.length} ${list.length === 1 ? "assembly" : "assemblies"}`,
          time: `${shown.date}T12:00:00+01:00`,
          extra: {
            [next ? "next_topic" : "last_topic"]: shown.topic,
            date: shown.date,
            time_of_day: shown.time || null,
            expected_participants: shown.attendees || null,
          },
        });
      }),
    );
  },
});
