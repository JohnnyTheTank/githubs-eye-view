import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 30;

export default defineSource({
  id: "neotropical-eagles",
  name: "Rare tropical eagles",
  repo: "LucasEmerickTorrezani/ebird-aguias-de-penacho-dashboard",
  category: "nature",
  theme: "wildlife",
  description: "A harpy, crested or hawk-eagle reported to eBird in the past 30 days (position blurred to protect it).",
  color: "#ffb347",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/observations.csv")), ",");
    if (!rows[0]?.comName || !("obsDt" in rows[0])) throw new Error("observations.csv: unexpected columns");
    const latest = (
      rows
        .map((r) => r.obsDt)
        .sort()
        .at(-1) ?? ""
    ).slice(0, 10);
    const from = new Date(Date.parse(latest) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows
        .filter((r) => r.obsDt >= from)
        .sort((a, b) => b.obsDt.localeCompare(a.obsDt))
        .map((r) => {
          const lat = num(r.lat);
          const lon = num(r.lng);
          if (lat === undefined || lon === undefined) return undefined;
          // Raptors are sensitive and some places are private farms: about 5 km precision, no place name.
          const blur = (v: number) => Math.round(v * 20) / 20;
          const how = num(r.howMany);
          return point(blur(lon), blur(lat), {
            title: r.comName,
            time: `${r.obsDt.slice(0, 10)}T12:00:00Z`,
            url: `https://ebird.org/species/${r.species}`,
            extra: { species_code: r.species, birds: how ?? null },
          });
        }),
    );
  },
});
