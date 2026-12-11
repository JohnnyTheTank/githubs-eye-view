import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, pick, point } from "../lib/define.ts";

const KIND: Record<string, string> = {
  "4": "Road closed",
  "5": "Traffic hindered",
  "6": "Road works",
};

/** "01-09-2026 08:00" (day first) → "2026-09-01". */
function roDate(s: string | undefined): string | undefined {
  const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(s ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export default defineSource({
  id: "romania-road-events",
  name: "National road closures and works (Romania)",
  repo: "gov2-ro/prometeu",
  category: "transport",
  theme: "transit",
  description: "A closure, restriction or work site in force on a Romanian national road or motorway.",
  color: "#ff8c42",
  license: "EUPL-1.2",
  async collect(ctx) {
    const rows = parseCsv(
      await ctx.text(ctx.raw(this.repo, "main", "data/andnet/csv/situatia-drumurilor-points.csv")),
      ",",
    );
    if (!rows.length || !("coords" in rows[0]) || !("categorie" in rows[0])) {
      throw new Error("situatia-drumurilor-points.csv: unexpected columns");
    }
    const today = new Date().toISOString().slice(0, 10);
    return compact(
      rows.map((r) => {
        const end = roDate(r.date_end);
        if (end && end < today) return undefined;
        // "coords" is "[lon, lat]"; the columns named lat/long are the wrong way round.
        const [lon, lat] = JSON.parse(r.coords || "[]");
        const kind = KIND[String(Math.trunc(Number(r.categorie)))] ?? "Road notice";
        const road = r.name.trim().split(/\s+/).pop();
        return point(lon, lat, {
          title: `${kind}: ${road}`,
          label: kind,
          time: roDate(r.date_start),
          url: "https://dispecerat.andnet.ro/",
          extra: pick({ cause: r.Cauza, km: r.Km, until: end }, ["cause", "km", "until"]),
        });
      }),
    );
  },
});
