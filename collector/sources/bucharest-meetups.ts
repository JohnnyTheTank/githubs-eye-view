import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS_AHEAD = 14;

export default defineSource({
  id: "bucharest-meetups",
  name: "Bucharest meetups",
  repo: "FlorinPopaCodes/bucharest-meetup-tracker",
  category: "society",
  theme: "culture",
  description: "An in-person community meetup or event in Bucharest happening in the next two weeks.",
  unit: "registered guests",
  color: "#ffcf56",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/events.csv")));
    if (!rows.length || !("start_at" in rows[0]) || !("lat" in rows[0]))
      throw new Error("events.csv: unexpected columns");
    const now = Date.now();
    const until = now + DAYS_AHEAD * 86_400_000;
    return compact(
      rows.map((r) => {
        const start = Date.parse(r.start_at);
        const end = Date.parse(r.end_at) || start + 3 * 3_600_000;
        if (!Number.isFinite(start) || end < now || start > until) return undefined;
        const guests = num(r.guest_count);
        // Venue only (first part of the address); hosts are often private people and are left out.
        const venue = (r.location || "").split(",")[0].trim();
        return point(r.lng, r.lat, {
          title: r.name,
          value: guests || undefined,
          label: guests ? `${guests} going` : undefined,
          time: new Date(start).toISOString(),
          url: r.url || undefined,
          extra: { venue: venue || null, starts: r.start_at },
        });
      }),
    );
  },
});
