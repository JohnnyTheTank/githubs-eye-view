import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 30;

/** Scope codes of the data file, in the order of the publisher's build script. */
const KINDS = [
  "protests in Iran",
  "rallies abroad",
  "strikes",
  "prison hunger strikes",
  "graffiti in Iran",
  "graffiti abroad",
  "posters or stickers",
];

export default defineSource({
  id: "iran-protests",
  name: "Protests by Iranians (30 days)",
  repo: "jaspertrp/iran-protests",
  category: "society",
  theme: "security",
  description:
    "A place in Iran or abroad where Iranians protested in the past 30 days according to public reports, counted as one protest per day and kind.",
  unit: "protests in 30 days",
  color: "#ff8fab",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ first: string; strings: string[]; rows: any[][] }>(
      ctx.raw(this.repo, "gh-pages", "data/protests.json"),
    );
    if (!Array.isArray(d.rows) || !Array.isArray(d.strings) || !d.first) {
      throw new Error("protests.json: unexpected format");
    }
    const first = Date.parse(d.first);
    const since = Date.now() - DAYS * 86_400_000;
    type Place = { rows: any[][]; lat: number; lon: number };
    const places = new Map<string, Place>();
    for (const r of d.rows) {
      // [id, day, lat, lon, scope, state, slogan, name, province, country, description, source, links, …]
      const [, day, lat, lon] = r;
      const at = first + day * 86_400_000;
      if (lat === null || lon === null || at < since || at > Date.now()) continue;
      const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
      const p: Place = places.get(key) ?? { rows: [], lat, lon };
      p.rows.push(r);
      places.set(key, p);
    }
    // The descriptions can name people who protested, so only places, kinds and source links are kept (ADR 0008).
    return compact(
      [...places].map(([key, p]) => {
        const rows = p.rows.sort((a, b) => b[1] - a[1]);
        const latest = rows[0];
        const kinds = new Map<string, number>();
        for (const r of rows) kinds.set(KINDS[r[4]] ?? "other", (kinds.get(KINDS[r[4]] ?? "other") ?? 0) + 1);
        const link = String(d.strings[latest[12]] ?? "").match(/https?:\/\/\S+/)?.[0];
        return point(p.lon, p.lat, {
          title: d.strings[latest[7]] || d.strings[latest[9]] || "Protest",
          value: rows.length,
          label: `${rows.length} in ${DAYS} days`,
          time: new Date(first + latest[1] * 86_400_000).toISOString().slice(0, 10),
          url: link?.replace(/;$/, ""),
          key,
          extra: {
            country: d.strings[latest[9]] || null,
            kinds: [...kinds].map(([k, n]) => `${k} ${n}`).join(", "),
          },
        });
      }),
    );
  },
});
