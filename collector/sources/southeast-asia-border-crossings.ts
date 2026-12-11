import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const FILES: [country: string, path: string][] = [
  ["Laos", "laos/checkpoints.csv"],
  ["Vietnam", "vietnam/vietnam-border-crossings.csv"],
  ["Cambodia", "cambodia/cambodia-border-crossings.csv"],
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default defineSource({
  id: "southeast-asia-border-crossings",
  name: "Border crossings in mainland Southeast Asia",
  repo: "laosbustickets/southeast-asia-transport-data",
  category: "transport",
  theme: "transit",
  description: "A land border crossing of Laos, Vietnam or Cambodia that travellers can use.",
  color: "#ff9ef0",
  license: "unspecified",
  async collect(ctx) {
    const lists = await Promise.all(
      FILES.map(async ([country, path]) => ({
        country,
        rows: parseCsv(await ctx.text(ctx.raw(this.repo, "main", path)), ","),
      })),
    );
    return compact(
      lists.flatMap(({ country, rows }) =>
        rows.map((r) => {
          const neighbour = r.neighbour || r.border_with;
          const evisa = r.evisa || r.vietnamese_evisa_for_entry || r.cambodian_evisa_for_entry;
          return point(r.lon ?? r.longitude, r.lat ?? r.latitude, {
            title: r.name || r.common_name,
            time: r.checked || r.verified || undefined,
            url: r.page_url || r.source_urls?.split(" ")[0] || undefined,
            extra: {
              between: `${country} and ${cap(neighbour)}`,
              status: r.status || null,
              opening_hours: r.hours || null,
              e_visa_accepted: evisa || null,
            },
          });
        }),
      ),
    );
  },
});
