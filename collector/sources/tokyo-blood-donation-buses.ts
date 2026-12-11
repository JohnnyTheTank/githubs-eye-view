import { compact, defineSource, point } from "../lib/define.ts";

/**
 * Municipal office locations [lon, lat] of Tokyo's 23 special wards, its cities, towns and island villages,
 * keyed by the slug used in stops.json. Approximate, from well-known city-hall coordinates.
 */
const PLACES: Record<string, [number, number]> = {
  chiyoda: [139.7536, 35.694],
  chuo: [139.772, 35.6706],
  minato: [139.7516, 35.6581],
  shinjuku: [139.7034, 35.6938],
  bunkyo: [139.7524, 35.7081],
  taito: [139.78, 35.7126],
  sumida: [139.8015, 35.7107],
  koto: [139.8171, 35.6728],
  shinagawa: [139.7302, 35.6092],
  meguro: [139.6982, 35.6413],
  ota: [139.716, 35.5613],
  setagaya: [139.6533, 35.6464],
  shibuya: [139.6982, 35.664],
  nakano: [139.6638, 35.7074],
  suginami: [139.6364, 35.6995],
  toshima: [139.7166, 35.7262],
  kita: [139.7336, 35.7528],
  arakawa: [139.7834, 35.7361],
  itabashi: [139.7093, 35.7512],
  nerima: [139.6517, 35.7356],
  adachi: [139.8044, 35.775],
  katsushika: [139.8473, 35.7436],
  edogawa: [139.8683, 35.7068],
  hachioji: [139.316, 35.6664],
  tachikawa: [139.4077, 35.7138],
  musashino: [139.5661, 35.7178],
  mitaka: [139.5596, 35.6836],
  ome: [139.2759, 35.788],
  fuchu: [139.4776, 35.6689],
  akishima: [139.3536, 35.7056],
  chofu: [139.5407, 35.6506],
  machida: [139.4386, 35.5486],
  koganei: [139.503, 35.6995],
  kodaira: [139.4775, 35.7285],
  hino: [139.395, 35.6713],
  higashimurayama: [139.4685, 35.7546],
  kokubunji: [139.4622, 35.7109],
  kunitachi: [139.4414, 35.6839],
  fussa: [139.3264, 35.7385],
  komae: [139.5786, 35.6348],
  higashiyamato: [139.4266, 35.7454],
  kiyose: [139.5265, 35.7857],
  higashikurume: [139.5296, 35.7586],
  musashimurayama: [139.3876, 35.7546],
  tama: [139.4463, 35.6369],
  inagi: [139.5047, 35.638],
  hamura: [139.311, 35.7672],
  akiruno: [139.2942, 35.7288],
  nishitokyo: [139.5383, 35.7256],
  mizuho: [139.3541, 35.7718],
  hinode: [139.2574, 35.7425],
  hinohara: [139.1478, 35.7266],
  okutama: [139.096, 35.8094],
  oshima: [139.3553, 34.7505],
  "toshima-village": [139.2797, 34.519],
  niijima: [139.2565, 34.3776],
  kozushima: [139.134, 34.2066],
  miyake: [139.48, 34.0778],
  mikurajima: [139.602, 33.896],
  hachijo: [139.7895, 33.1097],
  aogashima: [139.7673, 32.4573],
  ogasawara: [142.1917, 27.0944],
};

const DAYS_AHEAD = 7;

/** Small deterministic offset (≤ ~400 m) so several stops in one ward do not sit on top of each other. */
function spread(id: string): [number, number] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = ((h % 360) * Math.PI) / 180;
  const r = 0.002 + ((h >>> 9) % 100) * 0.00002;
  return [Math.cos(angle) * r, Math.sin(angle) * r];
}

function tokyoDate(ms: number): string {
  return new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
}

export default defineSource({
  id: "tokyo-blood-donation-buses",
  name: "Tokyo blood-donation buses",
  repo: "drdrongo/kenketsu-bus",
  category: "society",
  theme: "health",
  description:
    "Where a Japanese Red Cross blood-donation bus stops in Tokyo today or in the coming week (placed near the ward or city office).",
  color: "#ff4d6d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "site/data/stops.json"));
    if (!Array.isArray(d?.stops)) throw new Error("stops.json: no stops array");
    const today = tokyoDate(Date.now());
    const last = tokyoDate(Date.now() + DAYS_AHEAD * 86_400_000);
    return compact(
      d.stops
        .filter((s: any) => typeof s.date === "string" && s.date >= today && s.date <= last)
        .map((s: any) => {
          const c = PLACES[s.slug];
          if (!c) return undefined;
          const [dx, dy] = spread(String(s.id ?? s.venue));
          const hours = Array.isArray(s.hours) ? s.hours.join(", ") : "";
          return point(c[0] + dx, c[1] + dy, {
            title: s.venue ?? "Blood-donation bus",
            label: s.date === today ? `today ${hours}` : `${s.date} ${hours}`,
            time: `${s.date}T00:00:00+09:00`,
            url: s.reserve ?? s.map ?? undefined,
            extra: {
              date: s.date,
              hours,
              municipality: s.city ?? null,
              address: s.address ?? null,
              map: s.map ?? null,
            },
          });
        }),
    );
  },
});
