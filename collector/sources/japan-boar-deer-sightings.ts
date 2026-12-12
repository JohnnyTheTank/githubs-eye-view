import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const SPECIES: Record<string, string> = { inoshishi: "Wild boar", shika: "Sika deer", saru: "Macaque" };
const WINDOW_DAYS = 60;

export default defineSource({
  id: "japan-boar-deer-sightings",
  name: "Boar and deer sightings (Japan)",
  repo: "yasumorishima/japan-wildlife-sightings",
  category: "nature",
  theme: "wildlife",
  description: "A wild boar, deer or monkey reported to a Japanese prefecture in the latest two months of data.",
  unit: "animals",
  color: "#d9a066",
  license:
    "CC BY, sources: 秋田県 (Akita), 柏崎市 (Kashiwazaki), 白石市 (Shiroishi), processed by japan-wildlife-sightings; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/sightings.csv")), ",");
    if (!rows[0]?.species || !("occurred_at" in rows[0])) throw new Error("sightings.csv: unexpected columns");
    // Bears are already on the map from another source.
    const wanted = rows.filter((r) => SPECIES[r.species] && r.occurred_at);
    const latest =
      wanted
        .map((r) => r.occurred_at)
        .sort()
        .at(-1) ?? "";
    const from = new Date(Date.parse(latest) - WINDOW_DAYS * 86_400_000).toISOString();
    return compact(
      wanted
        .filter((r) => new Date(r.occurred_at).toISOString() >= from)
        .map((r) => {
          const lat = num(r.lat);
          const lon = num(r.lon);
          if (lat === undefined || lon === undefined) return undefined;
          const count = num(r.count) ?? 1;
          const kind = r.category || "report";
          // Reports often come from people's homes: blur to about 1 km and drop the address and free text.
          return point(Math.round(lon * 100) / 100, Math.round(lat * 100) / 100, {
            title: `${SPECIES[r.species]} ${kind}`,
            value: count,
            label: count > 1 ? `${count} animals` : kind,
            time: new Date(r.occurred_at).toISOString(),
            url: r.source_page || undefined,
            extra: {
              municipality: r.municipality || null,
              prefecture: r.pref || null,
              data_licence: r.license || null,
            },
          });
        }),
    );
  },
});
