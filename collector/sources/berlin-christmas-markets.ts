import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** "05.12.26" → "2026-12-05" */
function isoDate(s: string): string | undefined {
  const m = /^(\d\d)\.(\d\d)\.(\d\d)$/.exec(s?.trim() ?? "");
  return m ? `20${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export default defineSource({
  id: "berlin-christmas-markets",
  name: "Christmas markets in Berlin",
  repo: "technologiestiftung/weihnachtsmarktkarte",
  category: "society",
  theme: "culture",
  description:
    "A Christmas market in or around Berlin that is open now or still to come this season, with its opening hours.",
  color: "#e5383b",
  license:
    "CC BY, original data: Senatsverwaltung für Wirtschaft, Energie und Betriebe, Berlin, processed by Technologiestiftung Berlin; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "public/markets_2026.csv")), ";");
    if (!rows.length || !("lat" in rows[0]) || !("von" in rows[0]) || !("bis" in rows[0]))
      throw new Error("markets csv: unexpected columns");
    const today = new Date().toISOString().slice(0, 10);
    // Out of season the layer is empty.
    return compact(
      rows.map((r) => {
        const from = isoDate(r.von);
        const until = isoDate(r.bis);
        if (r.ignore === "1" || !from || !until || until < today) return undefined;
        return point(num(r.lng), num(r.lat), {
          title: r.name,
          label: from > today ? `opens ${from.slice(5)}` : `until ${until.slice(5)}`,
          url: r.w3?.startsWith("http") ? r.w3 : undefined,
          extra: {
            from,
            until,
            hours: r.oeffnungszeiten || null,
            district: r.bezirk || null,
            free_entry: r["immer-kostenlos"] === "1" ? "yes" : null,
            nearest_station: r.train || null,
          },
        });
      }),
    );
  },
});
