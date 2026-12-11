import { compact, defineSource, point } from "../lib/define.ts";

const KEEP_DAYS = 14;

export default defineSource({
  id: "dresden-fireworks",
  name: "Announced fireworks in Dresden",
  repo: "kiliankoe/woknallts",
  category: "society",
  theme: "culture",
  description: "A firework registered with the city of Dresden, coming up or set off in the past two weeks.",
  color: "#ff70a6",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/fireworks.json"));
    if (!Array.isArray(fc?.features)) throw new Error("fireworks.json: unexpected shape");
    const since = Date.now() - KEEP_DAYS * 86_400_000;
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const m = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}:\d{2})/.exec(p.abbrenn_datum ?? "");
        if (!m) return undefined;
        const time = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:00+01:00`;
        if (!(Date.parse(time) >= since)) return undefined;
        // The street address is left out and the pin rounded: some displays are private parties.
        const [lon, lat] = (f.geometry?.coordinates ?? []).map((v: number) => Math.round(v * 1000) / 1000);
        return point(lon, lat, {
          title: p.anlass ? `Fireworks: ${p.anlass}` : "Fireworks",
          label: `${m[1]}.${m[2]}.${m[3]} ${m[4]}`,
          time,
          extra: { occasion: p.anlass ?? null, shells_or_displays: p.anzahl ?? null, category: p.kategorie ?? null },
        });
      }),
    );
  },
});
