import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "mcbroken",
  name: "Broken McDonald's ice-cream machines",
  repo: "MrFlynn/mcbroken-archive",
  category: "society",
  theme: "culture",
  description: "McDonald's restaurants whose ice-cream machine is currently reported broken by mcbroken.com.",
  color: "#ffc72c",
  license: "Unlicense",
  async collect(ctx) {
    const d = await ctx.json<any[]>(ctx.raw(this.repo, "main", "mcbroken.json"), { maxBytes: 60_000_000 });
    if (!Array.isArray(d)) throw new Error("mcbroken.json is not an array");
    return compact(
      d.map((f) => {
        const p = f.properties ?? {};
        if (!p.is_broken || p.is_active === false) return undefined;
        // mcbroken's test/joke locations sit in the middle of an ocean ("KNIGHT RIDER LAB ATLANTIC OCEAN").
        if (/\bLAB\b.*\bOCEAN\b/i.test(p.street ?? "")) return undefined;
        const [lon, lat] = f.geometry?.coordinates ?? [];
        return point(lon, lat, {
          title: `McDonald's ${p.city ?? ""}`.trim(),
          value: 1,
          label: "ice-cream machine broken",
          extra: pick(p, ["street", "city", "state", "country", "last_checked"]),
        });
      }),
    );
  },
});
