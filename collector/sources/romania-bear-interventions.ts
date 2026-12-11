import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, pick, point } from "../lib/define.ts";

const WINDOW_DAYS = 60;

const ACTION: Record<string, string> = {
  alungare: "Bear chased away",
  relocare: "Bear relocated",
  impuscare: "Bear shot",
  eutanasiere: "Bear put down",
  tranchilizare: "Bear tranquillised",
};

export default defineSource({
  id: "romania-bear-interventions",
  name: "Bear call-outs (Romania)",
  repo: "gov2-ro/prometeu",
  category: "nature",
  theme: "wildlife",
  description:
    "An emergency intervention because of a brown bear in or near a Romanian town or village in the past 60 days (position rounded to about 1 km).",
  color: "#b5651d",
  license: "EUPL-1.2",
  async collect(ctx) {
    const rows = parseCsv(
      await ctx.text(ctx.raw(this.repo, "main", "data/interventii-urs/interventii-urs-normalised.csv")),
      ",",
    );
    if (!rows.length || !("event_type" in rows[0]) || !("judet" in rows[0])) {
      throw new Error("interventii-urs-normalised.csv: unexpected columns");
    }
    const today = new Date().toISOString().slice(0, 10);
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    // Names of officials and free-text descriptions stay out of the map.
    return compact(
      rows.map((r) => {
        const lat = num(r.lat);
        const lon = num(r.long);
        if (r.data < cutoff || r.data > today || lat === undefined || lon === undefined) return undefined;
        if (lon < 20 || lon > 30 || lat < 43.5 || lat > 48.5) return undefined;
        const what = ACTION[r.event_type] ?? "Bear intervention";
        return point(Math.round(lon * 100) / 100, Math.round(lat * 100) / 100, {
          title: `${what}: ${r.uat}, ${r.judet}`,
          label: what,
          time: r.data,
          url: "https://interventiiurs.mmap.ro/centralizator/",
          extra: pick({ county: r.judet, municipality: r.uat }, ["county", "municipality"]),
        });
      }),
    ).sort((a, b) => (b.properties.time ?? "").localeCompare(a.properties.time ?? ""));
  },
});
