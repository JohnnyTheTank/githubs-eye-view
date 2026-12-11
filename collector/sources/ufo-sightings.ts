import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "ufo-sightings",
  name: "UFO sighting reports",
  repo: "dumbscif/wntr",
  category: "society",
  theme: "culture",
  description:
    "A UFO/UAP sighting reported in the news in the last 30 days, placed at the named town; bigger dots have stronger evidence.",
  unit: "evidence grade (1 claim … 5 official)",
  color: "#39ff14",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/data/events.json"));
    if (!Array.isArray(d.reports)) throw new Error("events.json: no reports array");
    const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
    return compact(
      d.reports.map((r: any) => {
        if (r.kind !== "sighting") return undefined;
        const when: string = r.eventAt ?? r.publishedAt ?? r.eventDate ?? "";
        if (!when || (r.publishedAt ?? when) < cutoff) return undefined;
        const grade = num(r.grade?.level);
        const src = Array.isArray(r.sources) ? r.sources[0] : undefined;
        // Only headline, place and outlet: the summaries can quote witnesses by name.
        // Posts by private people (social media, reader reports) lose headline, link and handle (ADR 0008).
        const isPersonal = /@|\bpost\b|reader report|reddit|mastodon|youtube/i.test(String(src?.name ?? ""));
        return point(r.lon, r.lat, {
          title: r.place ?? r.country ?? "UFO sighting",
          value: grade,
          label: r.grade?.label,
          time: r.publishedAt ?? undefined,
          url: isPersonal ? undefined : src?.url,
          extra: pick(
            {
              headline: isPersonal ? undefined : r.title,
              sighting_date: r.eventDate,
              outlet: isPersonal ? "social media or reader report" : src?.name,
              sources: Array.isArray(r.sources) ? r.sources.length : undefined,
              location_precision: r.precision ? String(r.precision).split(" ")[0] : undefined,
            },
            ["headline", "sighting_date", "outlet", "sources", "location_precision"],
          ),
        });
      }),
    );
  },
});
