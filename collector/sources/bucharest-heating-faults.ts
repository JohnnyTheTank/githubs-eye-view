import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "bucharest-heating-faults",
  name: "Bucharest heating and hot water faults",
  repo: "tiXor-code/termo-data",
  category: "infrastructure",
  theme: "energy",
  description:
    "A district-heating substation in Bucharest that is currently delivering weak heating or none at all (hot water included).",
  unit: "severity (1 reduced, 2 stopped)",
  color: "#ff5e57",
  license: "Public information published by CMTEB / Termoenergetica SA (cmteb.ro); code MIT",
  async collect(ctx) {
    // An hourly copy of the heating company's live map page; the points sit in two inline JSON arrays.
    const html = await ctx.text(ctx.raw(this.repo, "main", "data/harta.html"));
    const meta = await ctx.json(ctx.raw(this.repo, "main", "data/meta.json"));
    if (!(Date.now() - Date.parse(meta.fetch_date_utc) < 3 * 86_400_000))
      throw new Error(`stale: fetched ${meta.fetch_date_utc}`);
    const time = meta["harta.html"]?.last_change_utc;
    const read = (colour: string): any[] => {
      const m = html.match(new RegExp(`var passedFeatures_${colour} = (\\[.*?\\]);\\s*\\n`));
      if (!m) throw new Error(`harta.html: no ${colour} points`);
      return JSON.parse(m[1]);
    };
    const levels = [
      { points: read("galben"), severity: 1, label: "reduced supply" },
      { points: read("rosu"), severity: 2, label: "supply stopped" },
    ];
    return compact(
      levels.flatMap((l) =>
        l.points.map((p) =>
          point(p.longitudine, p.latitudine, {
            title: `Heating substation ${String(p.denumire).trim()}`,
            value: l.severity,
            label: l.label,
            time,
            url: "https://www.cmteb.ro/harta_stare_sistem_termoficare_bucuresti.php",
            extra: {
              cause: String(p.stare).trim().slice(0, 200),
              affects: /ACC/.test(p.tip) ? "hot water and heating" : "heating",
              expected_fix: p.remediere ?? null,
            },
          }),
        ),
      ),
    );
  },
});
