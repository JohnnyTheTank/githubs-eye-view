import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";

/** Taiwan's counties by official code: [name, lon, lat] (approximate county seats and centres). */
const COUNTIES: Record<string, [string, number, number]> = {
  "63000": ["Taipei", 121.56, 25.04],
  "64000": ["Kaohsiung", 120.35, 22.66],
  "65000": ["New Taipei", 121.46, 25.01],
  "66000": ["Taichung", 120.68, 24.16],
  "67000": ["Tainan", 120.23, 23.0],
  "68000": ["Taoyuan", 121.25, 24.97],
  "10002": ["Yilan County", 121.74, 24.7],
  "10004": ["Hsinchu County", 121.05, 24.8],
  "10005": ["Miaoli County", 120.82, 24.56],
  "10007": ["Changhua County", 120.52, 24.04],
  "10008": ["Nantou County", 120.69, 23.91],
  "10009": ["Yunlin County", 120.45, 23.71],
  "10010": ["Chiayi County", 120.4, 23.46],
  "10013": ["Pingtung County", 120.52, 22.62],
  "10014": ["Taitung County", 121.14, 22.76],
  "10015": ["Hualien County", 121.6, 23.98],
  "10016": ["Penghu County", 119.58, 23.57],
  "10017": ["Keelung", 121.74, 25.13],
  "10018": ["Hsinchu City", 120.97, 24.8],
  "10020": ["Chiayi City", 120.45, 23.48],
  "09007": ["Lienchiang (Matsu)", 119.95, 26.16],
  "09020": ["Kinmen", 118.32, 24.44],
};

export default defineSource({
  id: "taiwan-dengue",
  name: "Dengue in Taiwan",
  repo: "kiang/dengue",
  category: "society",
  theme: "health",
  description: "Dengue cases confirmed in a Taiwanese county this year, caught locally or abroad.",
  unit: "cases this year",
  color: "#f97316",
  license: "CC BY compatible, Data source: Taiwan Centers for Disease Control; code MIT",
  async collect(ctx) {
    const year = new Date(Date.now() - 14 * 86_400_000).getUTCFullYear();
    const sum = await ctx.json(ctx.raw(this.repo, "master", `docs/daily/${year}/sum.json`));
    if (!sum?.local || !sum?.import) throw new Error("sum.json: unexpected shape");
    const out: GeoFeature[] = [];
    for (const [code, [name, lon, lat]] of Object.entries(COUNTIES)) {
      const local = num(sum.local[code]) ?? 0;
      const imported = num(sum.import[code]) ?? 0;
      const total = local + imported;
      if (!total) continue;
      const f = point(lon, lat, {
        title: name,
        value: total,
        label: `${total} cases in ${year}`,
        extra: { caught_locally: local, imported },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
