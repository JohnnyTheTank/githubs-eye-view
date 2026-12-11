import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Zurich's public baths keyed by the id in the city's feed: [lon, lat], from common map knowledge. */
const BATHS: Record<string, [number, number]> = {
  fb006: [8.5385, 47.4048], // Allenmoos
  fb008: [8.5716, 47.4056], // Auhof
  fb012: [8.5079, 47.3669], // Heuried
  fb018: [8.4903, 47.4004], // Zwischen den Hölzern
  flb6939: [8.5236, 47.3903], // Oberer Letten
  flb6940: [8.5328, 47.3846], // Unterer Letten
  flb6941: [8.5419, 47.3685], // Frauenbad Stadthausquai
  flb6942: [8.5362, 47.3704], // Männerbad Schanzengraben
  "LETZI-1": [8.4983, 47.3792], // Letzigraben
  seb6946: [8.536, 47.3565], // Mythenquai
  seb6947: [8.5604, 47.3509], // Tiefenbrunnen
  seb6948: [8.5367, 47.3452], // Wollishofen
  "SSD-10": [8.5475, 47.3607], // Utoquai
  "SSD-11": [8.5578, 47.4222], // Seebach
  "SSD-13": [8.5755, 47.3732], // Dolder
  "SSD-2": [8.5004, 47.4003], // Bläsi (Höngg)
  "SSD-3": [8.557, 47.3725], // Bungertwies
  "SSD-4": [8.5332, 47.3745], // Hallenbad City
  "SSD-5": [8.5226, 47.3978], // Wärmebad Käferberg
  "SSD-6": [8.5235, 47.3281], // Leimbach
  "SSD-7": [8.5555, 47.4113], // Oerlikon
};

export default defineSource({
  id: "zurich-pool-guests",
  name: "Zurich public pools",
  repo: "Ruslanbek0809/zurich-pool-occupancy-log",
  category: "society",
  theme: "culture",
  description: "A public bath in Zurich and the most guests it held at once in the past 24 hours.",
  unit: "guests at the busiest moment",
  color: "#00b4d8",
  license: "unspecified",
  async collect(ctx) {
    const month = new Date(Date.now() - 3_600_000).toISOString().slice(0, 7);
    const csv = await ctx.text(ctx.raw(this.repo, "main", `data/${month}.csv`));
    // About 25 baths every 15 minutes.
    const rows = parseCsv(tailCsv(csv, 2600), ",");
    if (!rows[0] || !("currentfill" in rows[0]) || !("uid" in rows[0])) throw new Error("pool log: unexpected columns");
    const newest =
      rows
        .map((r) => r.logged_at_utc)
        .sort()
        .at(-1) ?? "";
    const since = new Date(Date.parse(newest) - 86_400_000).toISOString();
    const baths = new Map<string, { name: string; peak: number; now: number }>();
    for (const r of rows) {
      if (r.logged_at_utc < since) continue;
      const guests = num(r.currentfill) ?? 0;
      const b = baths.get(r.uid) ?? { name: r.name, peak: 0, now: 0 };
      b.peak = Math.max(b.peak, guests);
      if (r.logged_at_utc === newest) b.now = guests;
      baths.set(r.uid, b);
    }
    return compact(
      [...baths].map(([uid, b]) => {
        const at = BATHS[uid];
        // Baths closed for the season report nobody all day.
        if (!at || b.peak === 0) return undefined;
        return point(at[0], at[1], {
          title: b.name,
          value: b.peak,
          label: `up to ${b.peak} guests`,
          time: newest,
          extra: { peak_last_24h: b.peak, guests_at_latest_reading: b.now },
        });
      }),
    );
  },
});
