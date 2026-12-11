import { compact, defineSource, point } from "../lib/define.ts";

const DAY = 86_400_000;

export default defineSource({
  id: "korea-festivals",
  name: "Festivals in South Korea",
  repo: "acencoff22-rgb/festival-calendar",
  category: "society",
  theme: "culture",
  description:
    "A festival in South Korea that is on now or starts within three weeks, from tourism and culture portals.",
  unit: "days still to run",
  color: "#ff5d8f",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "festivals.json"));
    if (!Array.isArray(d?.festivals) || d.festivals.length < 500) throw new Error("festivals.json: unexpected shape");
    // Dates are Korean calendar days.
    const today = Date.parse(new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10));
    const seen = new Set<string>();
    const features = compact(
      (d.festivals as any[]).map((f) => {
        const start = Date.parse(f.startDate);
        const end = Date.parse(f.endDate);
        if (f.type !== "festival" || !(end >= today && start <= today + 21 * DAY)) return undefined;
        // Year-round programmes are not festivals.
        if (end - start > 120 * DAY || typeof f.lat !== "number" || typeof f.lon !== "number") return undefined;
        // The same festival comes from several portals under slightly different names.
        const key = `${f.startDate}|${f.endDate}|${f.lat.toFixed(2)},${f.lon.toFixed(2)}`;
        if (seen.has(key)) return undefined;
        seen.add(key);
        const left = Math.round((end - today) / DAY) + 1;
        return point(f.lon, f.lat, {
          title: f.title,
          value: left,
          label: start > today ? `from ${f.startDate.slice(5)}` : `until ${f.endDate.slice(5)}`,
          url: String(f.detailUrl ?? "").startsWith("http") ? f.detailUrl : undefined,
          extra: { from: f.startDate, until: f.endDate, venue: f.location || null, region: f.area || null },
        });
      }),
    );
    if (features.length < 10) throw new Error("festivals.json: hardly any current festivals");
    return features;
  },
});
