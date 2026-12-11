import { compact, defineSource, num, point } from "../lib/define.ts";

/** Bears are sparse in winter (hibernation), so a month gives a readable map all year round. */
const WINDOW_DAYS = 30;

const SPECIES: Record<string, string> = {
  ツキノワグマ: "Asian black bear",
  ヒグマ: "Brown bear",
  クマ: "Bear",
};

/** Kind of report: sighting, traces (tracks, droppings), injury to a person, … */
function kindEn(kind: string): string {
  if (kind.includes("目撃")) return "sighting";
  if (kind.includes("痕跡")) return "traces";
  if (kind.includes("人身") || kind.includes("被害")) return "injury";
  if (kind.includes("捕獲")) return "capture";
  return kind;
}

export default defineSource({
  id: "japan-bear-sightings",
  name: "Bear sightings (Japan)",
  repo: "nigaoeichiba-ai/sokuhou-collector",
  category: "nature",
  theme: "wildlife",
  description: "A bear sighting or bear traces reported by a Japanese prefecture in the past 30 days.",
  unit: "bears seen",
  color: "#c8743a",
  license: "unspecified",
  async collect(ctx) {
    // One file per prefecture or city (akita_kuma.json, niigata_kuma.json, …). Only some carry coordinates.
    const files = (await ctx.listDir(this.repo, "main", "data")).filter((f) => f.name.endsWith("_kuma.json"));
    if (files.length === 0) throw new Error("no *_kuma.json files found");
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    const out = [];
    for (const f of files) {
      const d = await ctx.json(ctx.raw(this.repo, "main", f.path));
      if (!Array.isArray(d?.sightings)) continue;
      const region = f.name.replace(/_kuma\.json$/, "");
      for (const s of d.sightings) {
        if (s?.lat == null || s?.lon == null) continue;
        const when = String(s.observed_at ?? "");
        if (when.slice(0, 10) < cutoff) continue;
        const count = num(s.count);
        const species = SPECIES[s.species] ?? s.species ?? "Bear";
        const kind = kindEn(String(s.kind ?? ""));
        out.push(
          point(s.lon, s.lat, {
            title: `${species} ${kind}`,
            value: count ?? 1,
            label: count && count > 1 ? `${count} bears` : kind,
            time: when.length > 10 ? new Date(when).toISOString() : when,
            extra: { municipality: s.city ?? null, kind_ja: s.kind ?? null, feed: region },
          }),
        );
      }
    }
    return compact(out).sort((a, b) => (b.properties.time ?? "").localeCompare(a.properties.time ?? ""));
  },
});
