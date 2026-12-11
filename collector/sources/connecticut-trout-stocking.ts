import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 45;

interface Water {
  waterbody: string;
  towns: string[];
  management_type?: string;
  stocked_dates?: string[];
}

export default defineSource({
  id: "connecticut-trout-stocking",
  name: "Trout stocking (Connecticut)",
  repo: "kristoffersingleton/trout_tracker",
  category: "nature",
  theme: "wildlife",
  description: "A Connecticut lake or river that the state stocked with trout in the past 45 days.",
  unit: "stockings",
  color: "#4fffd0",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ all_locations?: Water[]; report_date?: string }>(
      ctx.raw(this.repo, "main", "stocking_data.json"),
    );
    if (!Array.isArray(d.all_locations)) throw new Error("stocking_data.json: no all_locations");
    // Town centres shipped with the repo: a water is placed at its first town.
    const towns = await ctx.json<Record<string, { lat: number; lon: number }>>(
      ctx.raw(this.repo, "main", "ct_town_coords.json"),
    );
    const from = new Date(Date.parse(d.report_date ?? "") - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    const used = new Map<string, number>();
    return compact(
      d.all_locations.map((w) => {
        const dates = (w.stocked_dates ?? []).filter((x) => x >= from).sort();
        const latest = dates.at(-1);
        const town = towns[w.towns?.[0]];
        if (!latest || !town) return undefined;
        // Several waters share a town centre: spread them out a little.
        const n = used.get(w.towns[0]) ?? 0;
        used.set(w.towns[0], n + 1);
        const angle = n * 2.4;
        const r = 0.012 * Math.sqrt(n);
        return point(town.lon + r * Math.cos(angle), town.lat + r * Math.sin(angle), {
          title: w.waterbody,
          value: dates.length,
          label: `stocked ${latest}`,
          time: `${latest}T12:00:00Z`,
          url: "https://portal.ct.gov/deep/fishing/weekly-reports/fishing-reports",
          extra: { towns: w.towns.join(", "), management: w.management_type ?? null, latest_stocking: latest },
        });
      }),
    );
  },
});
