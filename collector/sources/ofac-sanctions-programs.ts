import { compact, defineSource, point } from "../lib/define.ts";

/** Sanctions programme tag → the country it targets. Thematic programmes (terrorism, drugs) have none. */
const PROGRAMS: [RegExp, string][] = [
  [/RUSSIA|UKRAINE/, "RU"],
  [/IRAN|IRGC|IFSR/, "IR"],
  [/DPRK/, "KP"],
  [/CUBA/, "CU"],
  [/VENEZUELA/, "VE"],
  [/BELARUS/, "BY"],
  [/BURMA/, "MM"],
  [/IRAQ/, "IQ"],
  [/PAARSS|SYRIA/, "SY"],
  [/NICARAGUA/, "NI"],
  [/LIBYA/, "LY"],
  [/SUDAN/, "SD"],
  [/DRCONGO/, "CD"],
  [/SOMALIA/, "SO"],
  [/^CAR\b/, "CF"],
  [/YEMEN/, "YE"],
  [/BALKANS/, "RS"],
  [/ETHIOPIA/, "ET"],
  [/LEBANON/, "LB"],
  [/HONGKONG|HK-EO/, "HK"],
  [/CMIC/, "CN"],
];

export default defineSource({
  id: "ofac-sanctions-programs",
  name: "US sanctions listings by target country",
  repo: "markschaver/SDN",
  category: "society",
  theme: "security",
  description:
    "Number of entries on the US Treasury's sanctions list (SDN) under programmes aimed at each country; terrorism and drug programmes are not counted.",
  unit: "listed entries",
  color: "#b388ff",
  license: "unspecified",
  async collect(ctx) {
    // Headerless CSV: number, name, type, programme, … Only the programme column is read.
    const text = await ctx.text(ctx.raw(this.repo, "master", "data.csv"));
    const counts = new Map<string, Map<string, number>>();
    let rows = 0;
    for (const line of text.split("\n")) {
      const m = /^\d+,"(?:[^"]|"")*",(?:-0- |"[^"]*"),"([^"]*)"/.exec(line);
      if (!m) continue;
      rows++;
      const tags = m[1].split(/\]\s*\[/).map((t) => t.replace(/[[\]]/g, ""));
      const hit = new Set<string>();
      for (const tag of tags) {
        const p = PROGRAMS.find(([re]) => re.test(tag));
        if (!p || hit.has(p[1])) continue;
        hit.add(p[1]);
        const per = counts.get(p[1]) ?? new Map<string, number>();
        per.set(tag, (per.get(tag) ?? 0) + 1);
        counts.set(p[1], per);
      }
    }
    if (rows < 1000) throw new Error(`SDN data.csv: only ${rows} readable rows`);
    return compact(
      [...counts.entries()].map(([iso, per]) => {
        const c = ctx.gaz.country(iso);
        if (!c) return undefined;
        const total = [...per.values()].reduce((a, b) => a + b, 0);
        const top = [...per.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
        return point(c.lon, c.lat, {
          title: c.name,
          value: total,
          label: `${total} listings`,
          url: "https://sanctionssearch.ofac.treas.gov/",
          extra: { programmes: top.map(([t, n]) => `${t} (${n})`).join(", ") },
        });
      }),
    );
  },
});
