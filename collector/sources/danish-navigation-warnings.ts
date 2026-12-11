import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "danish-navigation-warnings",
  name: "Danish and Icelandic sea warnings",
  repo: "hansjoni/Noticed-data",
  category: "transport",
  theme: "ships",
  description:
    "A spot in a warning to ships now in force from Denmark or Iceland, such as firing practice or a missing buoy.",
  color: "#c8b6ff",
  license: "GPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "HEAD", "warnings.json"));
    if (!Array.isArray(d?.records)) throw new Error("warnings.json: no records");
    if (Date.now() - Date.parse(d.generatedAt) > 14 * 86_400_000) throw new Error("warnings.json is out of date");
    return compact(
      d.records.map((r: any) => {
        if (r.status !== "active") return undefined;
        const c: any[] = r.geometry?.coordinates ?? [];
        if (c.length === 0) return undefined;
        const lon = c.reduce((s, p) => s + p.longitude, 0) / c.length;
        const lat = c.reduce((s, p) => s + p.latitude, 0) / c.length;
        // "g-301-26 · Denmark. The Liim Fiord. Buoy missing." → drop the number in front.
        const title = String(r.titleEn ?? "")
          .replace(/^.*?·\s*/, "")
          .replace(/\s+/g, " ")
          .trim();
        const parts = title.split(".").map((s) => s.trim());
        const kind = /firing/i.test(title) ? "Firing exercise" : parts.filter(Boolean).at(-1);
        return point(lon, lat, {
          title: title.length > 120 ? `${title.slice(0, 117)}…` : title,
          label: kind,
          time: r.publishedAt,
          url: r.sourceUrlEn || undefined,
          extra: { authority: r.authority },
        });
      }),
    );
  },
});
