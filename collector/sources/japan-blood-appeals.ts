import { compact, defineSource, point } from "../lib/define.ts";

/** The seven Red Cross blood blocks, placed at their block centre's city. */
const BLOCKS: Record<string, [number, number, string]> = {
  hkd: [141.35, 43.06, "Hokkaido"],
  th: [140.87, 38.27, "Tohoku"],
  ktks: [139.69, 35.69, "Kanto-Koshinetsu"],
  tkhr: [136.91, 35.18, "Tokai-Hokuriku"],
  kk: [135.5, 34.69, "Kinki"],
  csk: [132.46, 34.39, "Chugoku-Shikoku"],
  bc9: [130.4, 33.59, "Kyushu"],
};
const KINDS: Record<string, string> = { "400": "whole blood 400 ml", "200": "whole blood 200 ml", plasma: "apheresis" };
const TYPES = ["A", "O", "B", "AB"];
/** The four levels on the Red Cross pages; 100 means supply is fine. */
const LEVELS: Record<number, string> = { 0: "very short", 25: "short", 50: "worrying" };

export default defineSource({
  id: "japan-blood-appeals",
  name: "Japan blood donation appeals",
  repo: "ao-zzz/kenketsu-map",
  category: "society",
  theme: "health",
  description:
    "A Japanese Red Cross region and how many of its 12 blood-type and donation-kind boxes ask for donors today.",
  unit: "appeals",
  color: "#ff0a54",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!Array.isArray(data?.blocks) || !data.checkedAt) throw new Error("latest.json: unexpected shape");
    return compact(
      data.blocks.map((b: any) => {
        const block = BLOCKS[b.id];
        if (!block) return undefined;
        let appeals = 0;
        const extra: Record<string, string> = {};
        for (const [kind, levels] of Object.entries<number[]>(b.values ?? {})) {
          const asking = levels.flatMap((v, i) => (LEVELS[v] ? [`${TYPES[i]} ${LEVELS[v]}`] : []));
          appeals += asking.length;
          extra[KINDS[kind] ?? kind] = asking.join(", ") || "supply is fine";
        }
        return point(block[0], block[1], {
          title: `${block[2]} block`,
          value: appeals,
          label: appeals ? `${appeals} of 12 ask for donors` : "supply is fine",
          time: data.checkedAt,
          extra,
        });
      }),
    );
  },
});
