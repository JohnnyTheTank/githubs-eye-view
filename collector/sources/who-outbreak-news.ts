import { compact, defineSource, point } from "../lib/define.ts";

/** The upstream copy of the WHO feed mixes recent and decades-old notices; keep only the last few years. */
const MAX_AGE_DAYS = 3 * 365;

export default defineSource({
  id: "who-outbreak-news",
  name: "WHO Disease Outbreak News",
  repo: "ihelfrich/hantavirus-observatory",
  category: "society",
  theme: "health",
  description: "A recent WHO Disease Outbreak News notice, placed at the country it is about.",
  color: "#c77dff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "who_don.json"));
    if (!Array.isArray(d?.items)) throw new Error("who_don.json: no items array");
    const since = Date.now() - MAX_AGE_DAYS * 86_400_000;
    return compact(
      d.items.map((it: any) => {
        const t = Date.parse(it.ts || it.date);
        if (!Number.isFinite(t) || t < since) return undefined;
        const title = String(it.title ?? "");
        // "Measles – Nepal", "Avian Influenza A (H5N1) - Cambodia", "HIV cases–Pakistan"
        // A hyphen only separates when spaced ("vaccine-derived" must stay whole); dashes always do.
        const seps = [...title.matchAll(/\s*[–—]\s*|\s+-\s*/g)];
        const sep = seps[seps.length - 1];
        if (!sep || sep.index === undefined) return undefined;
        const place = title.slice(sep.index + sep[0].length).trim();
        const c = ctx.gaz.country(place) ?? ctx.gaz.country(place.replace(/^the\s+/i, ""));
        if (!c) return undefined;
        const disease = title.slice(0, sep.index).trim();
        return point(c.lon, c.lat, {
          title,
          label: disease || title,
          time: new Date(t).toISOString(),
          url: it.url,
          extra: { country: c.name, date: it.date ?? null, summary: it.summary ?? null },
        });
      }),
    );
  },
});
