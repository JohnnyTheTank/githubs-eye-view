import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAY = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/**
 * First visit on or after `from` (UTC midnight). The timetables use two rules only:
 * every n weeks from a start date, or the nth weekday of each month.
 */
function nextVisit(rule: string, weekday: number, start: number, from: number): number | undefined {
  const weekly = /^FREQ=WEEKLY;INTERVAL=(\d+)$/.exec(rule);
  if (weekly) {
    const step = Number(weekly[1]) * 7 * DAY;
    const first = start + ((weekday - new Date(start).getUTCDay() + 7) % 7) * DAY;
    return first >= from ? first : first + Math.ceil((from - first) / step) * step;
  }
  const monthly = /^FREQ=MONTHLY;BYDAY=(\d)(SU|MO|TU|WE|TH|FR|SA)$/.exec(rule);
  if (!monthly) return undefined;
  const nth = Number(monthly[1]);
  const wd = BYDAY.indexOf(monthly[2]);
  const now = new Date(from);
  for (let m = 0; m < 3; m++) {
    const firstOfMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + m, 1);
    const offset = (wd - new Date(firstOfMonth).getUTCDay() + 7) % 7;
    const day = firstOfMonth + (offset + (nth - 1) * 7) * DAY;
    if (day >= from && day >= start && new Date(day).getUTCMonth() === new Date(firstOfMonth).getUTCMonth()) return day;
  }
  return undefined;
}

export default defineSource({
  id: "uk-mobile-library-stops",
  name: "Mobile library stops this week, UK",
  repo: "LibrariesHacked/mobilelibraries-data",
  category: "society",
  theme: "culture",
  description: "A public stop where a UK mobile library van is due in the next seven days, and when.",
  unit: "minutes the van stays",
  color: "#ff8fab",
  license: "Adapted from council publications under the Open Government Licence v3.0 where applicable; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/uk_mobile_library_stops.csv")));
    if (rows.length < 3000 || !("frequency" in rows[0]) || !("geox" in rows[0]) || !("arrival" in rows[0]))
      throw new Error("uk_mobile_library_stops.csv: unexpected columns");
    const today = Date.parse(new Date().toISOString().slice(0, 10));
    const stops = new Map<string, { visit: number; row: Record<string, string> }>();
    for (const r of rows) {
      if (r.type !== "Public") continue;
      const start = Date.parse(r.start);
      const weekday = WEEKDAYS.indexOf(r.day);
      if (!Number.isFinite(start) || weekday < 0) continue;
      const visit = nextVisit(r.frequency, weekday, start, Math.max(today, start));
      if (visit === undefined || visit >= today + 7 * DAY) continue;
      if (r.end && visit > Date.parse(r.end)) continue;
      const key = `${r.geox},${r.geoy}`;
      const known = stops.get(key);
      if (!known || visit < known.visit) stops.set(key, { visit, row: r });
    }
    const features = compact(
      [...stops.values()].map(({ visit, row: r }) => {
        const [ah, am] = r.arrival.split(":").map(Number);
        const [dh, dm] = r.departure.split(":").map(Number);
        const minutes = dh * 60 + dm - (ah * 60 + am);
        const date = new Date(visit).toISOString().slice(0, 10);
        return point(num(r.geox), num(r.geoy), {
          title: r.community && r.community !== r.stop ? `${r.stop}, ${r.community}` : r.stop,
          value: minutes > 0 ? minutes : undefined,
          label: `${r.day.slice(0, 3)} ${r.arrival}`,
          url: r.timetable.startsWith("https://") ? r.timetable : undefined,
          extra: {
            next_visit: `${r.day} ${date}`,
            time: `${r.arrival} – ${r.departure}`,
            council: r.local_authority,
          },
        });
      }),
    );
    if (features.length < 100) throw new Error("uk_mobile_library_stops.csv: hardly any visits this week");
    return features;
  },
});
