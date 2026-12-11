import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Italian wall-clock time ("2026-12-10 20:23:19") to an ISO time with the right offset. */
function rome(local: string): string {
  const iso = local.replace(" ", "T").replace(/\.\d+$/, "");
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", timeZoneName: "longOffset" })
    .formatToParts(new Date(`${iso}Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  return `${iso}${zone?.replace("GMT", "") || "+01:00"}`;
}

export default defineSource({
  id: "trento-car-parks",
  name: "Free spaces in Trento car parks",
  repo: "napo/parklogtrento",
  category: "transport",
  theme: "transit",
  description: "A public car park in Trento, Italy, with the number of free spaces it last reported.",
  unit: "free spaces",
  color: "#c3a6ff",
  license: "WTFPL",
  async collect(ctx) {
    const [latestText, parksText] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/last_parks.csv")),
      ctx.text(ctx.raw(this.repo, "main", "data/parks.csv")),
    ]);
    // parks.csv (positions) is older than last_parks.csv (counts); they share `id`.
    const where = new Map<string, [number, number]>();
    for (const p of parseCsv(parksText, ",")) {
      const m = /POINT \(([-\d.]+) ([-\d.]+)\)/.exec(p.geom ?? "");
      if (m) where.set(p.id, [Number(m[1]), Number(m[2])]);
    }
    const rows = parseCsv(latestText, ",");
    if (rows.length === 0 || !("freeslots" in rows[0])) throw new Error("unexpected last_parks.csv header");
    return compact(
      rows.map((r) => {
        const pos = where.get(r.id);
        if (r.type !== "park" || !pos) return undefined;
        const free = num(r.freeslots);
        return point(pos[0], pos[1], {
          title: r.name,
          value: free,
          label: free !== undefined ? `${free} free` : undefined,
          time: r.updated_at ? rome(r.updated_at) : undefined,
          url: r.link || undefined,
          key: r.id,
          extra: { capacity: num(r.capacity) ?? null },
        });
      }),
    );
  },
});
