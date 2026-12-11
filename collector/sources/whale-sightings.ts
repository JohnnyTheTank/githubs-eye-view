import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 14;

export default defineSource({
  id: "whale-sightings",
  name: "Whale sightings",
  repo: "stephenhartwd-blip/whale-sightings-json",
  category: "nature",
  theme: "wildlife",
  description:
    "A whale, orca or shark sighting reported by whale-watching operators or on iNaturalist in the past two weeks.",
  color: "#4fd1ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<any[]>(ctx.raw(this.repo, "main", "whale_sightings.json"));
    if (!Array.isArray(d)) throw new Error("whale_sightings.json is not an array");
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      d
        .filter((s) => String(s.date ?? "") >= cutoff)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .map((s) =>
          // `info` and `photoAttribution` name the iNaturalist observer, so they are left out.
          point(s.longitude, s.latitude, {
            title: `${s.species ?? "Whale"} — ${s.area ?? "unknown area"}`,
            label: s.species,
            time: s.observedAt ?? s.date,
            url: typeof s.source === "string" && s.source.startsWith("http") ? s.source : undefined,
            extra: {
              behaviour: Array.isArray(s.behaviors)
                ? s.behaviors.filter((b: string) => b !== "reported").join(", ") || null
                : null,
              individual: s.individualName ?? null,
              season: s.seasonalStatus ?? null,
              notable: s.notable ?? null,
            },
          }),
        ),
    );
  },
});
