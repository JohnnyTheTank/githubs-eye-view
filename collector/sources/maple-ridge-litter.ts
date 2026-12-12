import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "maple-ridge-litter",
  name: "Litter picked up (Maple Ridge)",
  repo: "smohrs86/maple-ridge-open-litter-map",
  category: "nature",
  theme: "environment",
  description: "A spot where citizen scientists photographed litter in Maple Ridge, Canada, this month or last.",
  unit: "items",
  color: "#ffe066",
  license: "ODbL 1.0, © OpenLitterMap & Contributors; code MIT",
  async collect(ctx) {
    const index = await ctx.json<{ months?: { key: string; file: string }[] }>(
      ctx.raw(this.repo, "main", "data/index.json"),
    );
    const months = (index.months ?? [])
      .slice()
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-2);
    if (months.length === 0) throw new Error("index.json: no months");
    // One dot per place (about 10 m): the app logs several photos at the same spot.
    const spots = new Map<string, { lon: number; lat: number; items: number; last: string; groups: Set<string> }>();
    for (const m of months) {
      const fc = await ctx.json(ctx.raw(this.repo, "main", `data/${m.file}`));
      for (const f of fc.features ?? []) {
        const [x, y] = f.geometry?.coordinates ?? [];
        if (typeof x !== "number" || typeof y !== "number") continue;
        const p = f.properties ?? {};
        const lon = Math.round(x * 10_000) / 10_000;
        const lat = Math.round(y * 10_000) / 10_000;
        const s = spots.get(`${lon}|${lat}`) ?? { lon, lat, items: 0, last: "", groups: new Set<string>() };
        for (const o of p.objects ?? []) {
          s.items += o.quantity ?? 1;
          if (o.group) s.groups.add(o.group);
        }
        for (const t of p.tags ?? []) if (!p.objects?.length) s.items += t.quantity ?? 1;
        const time = String(p.datetime ?? "");
        if (time > s.last) s.last = time;
        spots.set(`${lon}|${lat}`, s);
      }
    }
    return compact(
      [...spots.values()]
        .sort((a, b) => b.last.localeCompare(a.last))
        .slice(0, 3000)
        .map((s) =>
          point(s.lon, s.lat, {
            title: s.groups.size ? `Litter: ${[...s.groups].slice(0, 3).join(", ")}` : "Litter",
            value: s.items || 1,
            label: s.items === 1 ? "1 item" : `${s.items || 1} items`,
            time: s.last ? new Date(s.last).toISOString() : undefined,
          }),
        ),
    );
  },
});
