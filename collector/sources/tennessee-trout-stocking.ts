import { compact, defineSource, point } from "../lib/define.ts";

interface Water {
  name: string;
  county: string;
  lat: number;
  lon: number;
  types?: string[];
  species?: string[];
  ev?: [string, string, string][];
}

const DAY = 86_400_000;

export default defineSource({
  id: "tennessee-trout-stocking",
  name: "Trout stocking schedule (Tennessee)",
  repo: "edwardphill/trout-stocker",
  category: "nature",
  theme: "wildlife",
  description: "A Tennessee water with a trout stocking scheduled in the past two weeks or the next six.",
  unit: "stockings",
  color: "#3fd8ff",
  license: "unspecified",
  // One schedule per season, with the dates up to the end of 2027.
  cadence: "yearly",
  async collect(ctx) {
    const d = await ctx.json<{ waters?: Water[]; source?: string; season?: string }>(
      ctx.raw(this.repo, "main", "data/stocking-tn.json"),
    );
    if (!Array.isArray(d.waters)) throw new Error("stocking-tn.json: no waters");
    const now = Date.now();
    const from = new Date(now - 14 * DAY).toISOString().slice(0, 10);
    const to = new Date(now + 42 * DAY).toISOString().slice(0, 10);
    return compact(
      d.waters.map((w) => {
        const dates = (w.ev ?? []).map((e) => e[0]).filter((x) => x >= from && x <= to);
        if (dates.length === 0) return undefined;
        const today = new Date(now).toISOString().slice(0, 10);
        const next = dates.find((x) => x >= today);
        const date = next ?? dates[dates.length - 1];
        return point(w.lon, w.lat, {
          title: w.name,
          value: dates.length,
          label: next ? `next ${date}` : `stocked ${date}`,
          time: `${date}T12:00:00Z`,
          url: d.source,
          extra: {
            county: w.county,
            species: w.species?.join(", ") ?? null,
            programme: w.types?.join(", ") ?? null,
            season: d.season ?? null,
          },
        });
      }),
    );
  },
});
