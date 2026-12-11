import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compact, defineSource, point } from "../lib/define.ts";

const DAY = 86_400_000;

/** Every row of the events table is one schema.org Event as JSON; node:sqlite needs a file to open. */
async function readEvents(bytes: Uint8Array): Promise<any[]> {
  const { DatabaseSync } = await import("node:sqlite");
  const dir = await mkdtemp(join(tmpdir(), "blr-"));
  try {
    const file = join(dir, "events.db");
    await writeFile(file, bytes);
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return db
        .prepare("SELECT event_json FROM events")
        .all()
        .map((r: any) => JSON.parse(r.event_json));
    } finally {
      db.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export default defineSource({
  id: "bangalore-events",
  name: "Events in Bengaluru this week",
  repo: "blr-today/dataset",
  category: "society",
  theme: "culture",
  description: "A venue in Bengaluru and how many talks, workshops, shows and other events it hosts in seven days.",
  unit: "events in 7 days",
  color: "#ffbe0b",
  license: "ODbL-1.0",
  async collect(ctx) {
    const events = await readEvents(
      await ctx.bytes(`https://github.com/${this.repo}/releases/latest/download/events.db`),
    );
    if (events.length < 100) throw new Error("events.db: unexpected content");
    const now = Date.now();
    const venues = new Map<string, { lon: number; lat: number; name: string; events: any[] }>();
    for (const e of events) {
      const geo = e.location?.geo;
      const start = Date.parse(e.startDate);
      const end = Date.parse(e.endDate ?? e.startDate);
      if (!geo || !e.location?.name || !(start < now + 7 * DAY) || !(end > now)) continue;
      const lat = Number(geo.latitude);
      const lon = Number(geo.longitude);
      // Greater Bengaluru only; some listings carry the coordinates of another city.
      if (!(lat > 12.6 && lat < 13.4 && lon > 77.2 && lon < 78)) continue;
      const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
      const venue = venues.get(key) ?? { lon, lat, name: String(e.location.name), events: [] };
      venue.events.push(e);
      venues.set(key, venue);
    }
    const features = compact(
      [...venues.values()].map((v) => {
        const next = v.events.sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
        const n = next.length;
        return point(v.lon, v.lat, {
          title: v.name,
          value: n,
          label: n === 1 ? "1 event" : `${n} events`,
          url: typeof next[0].url === "string" && next[0].url.startsWith("https://") ? next[0].url : undefined,
          extra: {
            events: n,
            on_now_or_next: [...new Set(next.map((e) => String(e.name).slice(0, 80)))].slice(0, 4).join(" · "),
          },
        });
      }),
    );
    if (features.length < 30) throw new Error("events.db: hardly any venues with events this week");
    return features;
  },
});
