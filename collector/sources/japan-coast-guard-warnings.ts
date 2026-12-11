import { compact, defineSource, point } from "../lib/define.ts";

/** First match wins: words in the Japanese title and category → English kind. */
const KINDS: [RegExp, string][] = [
  [/ミサイル/, "Missile warning"],
  [/宇宙ゴミ|ロケット/, "Rocket firing or falling debris"],
  [/海賊/, "Piracy"],
  [/火山|自然現象/, "Volcanic or natural activity"],
  [/射撃/, "Gunnery"],
  [/訓練/, "Naval or air exercise"],
  [/漂流/, "Drifting object"],
  [/海底施設|ケーブル/, "Work on subsea cables or pipes"],
  [/海洋調査/, "Survey work at sea"],
  [/海洋施設/, "Offshore structure"],
  [/航路標識|灯台|灯浮標/, "Buoy or light changed"],
  [/水深|浅所|沈船|障害物/, "Obstruction or shallow spot"],
];

/** "34-15.2N 129-08.3E" and "28-15-15N 146-29-47E" → [lon, lat] pairs of the first listed area. */
function positions(text: string): [number, number][] {
  const first = text.split(/(?:^|\s)B\.\s/)[0];
  const re = /(\d{1,3})-(\d{2}(?:\.\d+)?)(?:-(\d{2}))?\s*([NS])\s*(\d{1,3})-(\d{2}(?:\.\d+)?)(?:-(\d{2}))?\s*([EW])/g;
  const deg = (d: string, m: string, s: string | undefined, h: string) =>
    (h === "S" || h === "W" ? -1 : 1) * (Number(d) + Number(m) / 60 + Number(s ?? 0) / 3600);
  return [...first.matchAll(re)].map((x) => [deg(x[5], x[6], x[7], x[8]), deg(x[1], x[2], x[3], x[4])]);
}

export default defineSource({
  id: "japan-coast-guard-warnings",
  name: "Japan's sea warnings: gunfire, debris, drifters",
  repo: "kota-raven/raven-warnings",
  category: "transport",
  theme: "ships",
  description:
    "A place at sea around Japan named in a Japan Coast Guard warning in force: firing, exercises, debris or hazards.",
  color: "#ff9ecb",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "warnings.json"));
    if (!Array.isArray(d?.warnings)) throw new Error("warnings.json: no warnings array");
    if (Date.now() - Date.parse(d.generatedAt) > 14 * 86_400_000) throw new Error("warnings.json is out of date");
    const seen = new Set<string>();
    return compact(
      d.warnings.map((w: any) => {
        // NAVAREA XI is already part of the worldwide naval warnings layer.
        if (w.type !== "JAPANNW" && w.type !== "NAVTEX") return undefined;
        const text = String(w.rawText ?? "");
        if (/CANCEL INFORMATION/i.test(text)) return undefined;
        const at = positions(text);
        if (at.length === 0) return undefined;
        const lon = at.reduce((s, p) => s + p[0], 0) / at.length;
        const lat = at.reduce((s, p) => s + p[1], 0) / at.length;
        // Warnings about far oceans are copies of other countries' broadcasts.
        if (lon < 118 || lon > 160 || lat < 17 || lat > 50) return undefined;
        const kind = KINDS.find(([re]) => re.test(`${w.title} ${w.category}`))?.[1] ?? "Navigational warning";
        const key = `${kind}|${lon.toFixed(2)}|${lat.toFixed(2)}`;
        if (seen.has(key)) return undefined;
        seen.add(key);
        return point(lon, lat, {
          title: `${kind} (${w.type === "NAVTEX" ? "NAVTEX" : "Japan"} ${w.number})`,
          label: kind,
          time: w.publishedAt ?? undefined,
          url: w.sourceUrl,
          extra: {
            heading_japanese: String(w.title ?? ""),
            source: "Japan Coast Guard (edited)",
          },
        });
      }),
    );
  },
});
