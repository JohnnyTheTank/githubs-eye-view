import { parseCsv } from "../lib/csv.ts";
import { defineSource, point, validLonLat } from "../lib/define.ts";

const COUNTIES: Record<string, string> = {
  南投縣: "Nantou",
  嘉義市: "Chiayi City",
  嘉義縣: "Chiayi",
  基隆市: "Keelung",
  宜蘭縣: "Yilan",
  屏東縣: "Pingtung",
  彰化縣: "Changhua",
  新北市: "New Taipei",
  新竹市: "Hsinchu City",
  新竹縣: "Hsinchu",
  桃園市: "Taoyuan",
  澎湖縣: "Penghu",
  臺中市: "Taichung",
  臺北市: "Taipei",
  臺南市: "Tainan",
  臺東縣: "Taitung",
  花蓮縣: "Hualien",
  苗栗縣: "Miaoli",
  連江縣: "Lienchiang",
  金門縣: "Kinmen",
  雲林縣: "Yunlin",
  高雄市: "Kaohsiung",
};
const KINDS: Record<string, string> = {
  整地: "land levelled",
  堆置土石方: "soil or rock dumped",
  新增建物: "new structure",
  作物變化: "crop change",
  開挖整地: "excavation",
  其他: "other change",
  其他開挖整地: "other excavation",
  違規農業使用: "unlawful farm use",
  傾倒廢棄物: "waste dumped",
  開發建築用地: "building land",
  堆積土石: "soil or rock piled",
  整坡作業: "slope grading",
  道路變化: "road change",
  自然植被改變: "natural vegetation changed",
  "新增水域(漁塭或水塘)": "new pond or fish farm",
  移除建物: "structure removed",
  未依核定計畫施工: "works against the approved plan",
  道路: "road",
  處理廢棄物: "waste handling",
  違建: "illegal building",
  設置墳墓: "grave built",
  超限利用: "slope land overuse",
  河道變化: "river channel change",
  種植: "planting",
  採礦變化: "mining change",
  採取土石: "soil or rock extraction",
  未依規定期限改正: "not corrected in time",
  未取得出流管制計畫書核定函: "no approved runoff plan",
  "移除水域(漁塭或水塘)": "pond or fish farm removed",
  "修建道路或溝渠(含鐵、公路)": "road or ditch building",
  "設置公園、遊憩用地、運動場地或軍事訓練場": "park or training ground",
};
/** Grid cell in degrees (about 2 km), so that single plots are not pinpointed. */
const CELL = 0.02;
const WINDOW_DAYS = 90;

export default defineSource({
  id: "taiwan-land-changes",
  name: "Unlawful land changes (Taiwan, satellite)",
  repo: "kiang/landchg.tcd.gov.tw",
  category: "nature",
  theme: "environment",
  description:
    "A 2 km square in Taiwan where satellite-spotted land changes were found to break land-use rules in recent months.",
  unit: "violations",
  color: "#e07a3f",
  license: "CC BY 4.0, source: Taiwan land change detection system (landchg.tcd.gov.tw); code MIT",
  async collect(ctx) {
    // Folders are named after the year of the Taiwanese calendar (2026 = 115).
    const year = new Date().getUTCFullYear() - 1911;
    const rows: Record<string, string>[] = [];
    for (const y of [year - 1, year]) {
      for (const county of Object.keys(COUNTIES)) {
        const url = ctx.raw(this.repo, "master", `docs/csv/points/${y}/${county}.csv`);
        const text = await ctx.text(url).catch((e) => {
          if (e?.status === 404) return "";
          throw e;
        });
        for (const r of parseCsv(text, ",")) rows.push({ ...r, county });
      }
    }
    if (!rows[0] || !("查證結果" in rows[0])) throw new Error("land change CSV: unexpected columns");
    const latest = rows.reduce((max, r) => ((r.created ?? "") > max ? r.created : max), "").slice(0, 10);
    const from = new Date(Date.parse(latest) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    const cells = new Map<
      string,
      { x: number; y: number; n: number; last: string; county: string; kinds: Set<string> }
    >();
    for (const r of rows) {
      const date = String(r.created ?? "").slice(0, 10);
      if (r.查證結果 !== "違規" || date < from) continue;
      const c = validLonLat(r.longitude, r.latitude);
      if (!c) continue;
      const x = Math.floor(c[0] / CELL);
      const y = Math.floor(c[1] / CELL);
      const cell = cells.get(`${x}|${y}`) ?? { x, y, n: 0, last: date, county: r.county, kinds: new Set<string>() };
      cell.n++;
      if (date > cell.last) cell.last = date;
      cell.kinds.add(KINDS[r.變異類型] ?? "other change");
      cells.set(`${x}|${y}`, cell);
    }
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const out = [];
    for (const c of cells.values()) {
      const county = COUNTIES[c.county] ?? c.county;
      const f = point(round((c.x + 0.5) * CELL), round((c.y + 0.5) * CELL), {
        title: `Unlawful land change, ${county}`,
        value: c.n,
        label: c.n === 1 ? "1 violation" : `${c.n} violations`,
        time: `${c.last}T12:00:00Z`,
        url: "https://landchg.tcd.gov.tw/Module/RWD/Web/pub_exhibit.aspx",
        extra: { county, violations: c.n, kinds: [...c.kinds].slice(0, 4).join(", "), latest: c.last },
      });
      if (f) out.push(f);
    }
    return out.sort((a, b) => (b.properties.value ?? 0) - (a.properties.value ?? 0)).slice(0, 3000);
  },
});
