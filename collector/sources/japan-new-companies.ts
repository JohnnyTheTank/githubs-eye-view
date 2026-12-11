import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Prefecture codes 01..47 → [prefecture, capital city used as the dot's position]. */
const PREFECTURES = (
  "Hokkaido:Sapporo Aomori:Aomori Iwate:Morioka Miyagi:Sendai Akita:Akita Yamagata:Yamagata Fukushima:Fukushima " +
  "Ibaraki:Mito Tochigi:Utsunomiya Gunma:Maebashi Saitama:Saitama Chiba:Chiba Tokyo:Tokyo Kanagawa:Yokohama " +
  "Niigata:Niigata Toyama:Toyama Ishikawa:Kanazawa Fukui:Fukui-shi Yamanashi:Kofu Nagano:Nagano Gifu:Gifu " +
  "Shizuoka:Shizuoka Aichi:Nagoya Mie:Tsu Shiga:Otsu Kyoto:Kyoto Osaka:Osaka Hyogo:Kobe Nara:Nara-shi " +
  "Wakayama:Wakayama Tottori:Tottori-shi Shimane:Matsue Okayama:Okayama Hiroshima:Hiroshima Yamaguchi:Yamaguchi " +
  "Tokushima:Tokushima Kagawa:Takamatsu Ehime:Matsuyama Kochi:Kochi Fukuoka:Fukuoka Saga:Saga " +
  "Nagasaki:Nagasaki Kumamoto:Kumamoto Oita:Oita Miyazaki:Miyazaki Kagoshima:Kagoshima Okinawa:Naha"
)
  .split(" ")
  .map((p) => p.split(":"));

export default defineSource({
  id: "japan-new-companies",
  name: "Newly registered companies in Japan",
  repo: "code4fukui/gBizINFO",
  category: "society",
  theme: "economy",
  description:
    "Corporate numbers newly assigned to companies and other bodies in a Japanese prefecture in the past two weeks.",
  unit: "new registrations",
  color: "#f783ac",
  license: "MIT",
  async collect(ctx) {
    // One file per working day. The folder is too big to list through the API, so ask for each day.
    const days = Array.from({ length: 14 }, (_, i) =>
      new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""),
    );
    const files = await Promise.all(
      days.map(async (day) => {
        try {
          return await ctx.text(ctx.raw(this.repo, "main", `data/diff_${day}_created.csv`));
        } catch (e) {
          if ((e as { status?: number }).status === 404) return "";
          throw e;
        }
      }),
    );

    const counts = new Map<number, { all: number; kk: number; gk: number }>();
    const dates: string[] = [];
    for (const text of files) {
      if (!text) continue;
      for (const r of parseCsv(text, ",")) {
        // Company names and addresses are not read.
        const code = num(r.prefectureCode);
        // Leaves out old numbers that only now show up as new entries.
        if (code === undefined || !(Date.now() - Date.parse(r.assignmentDate) < 15 * 86_400_000)) continue;
        const c = counts.get(code) ?? { all: 0, kk: 0, gk: 0 };
        c.all++;
        if (r.kind === "株式会社") c.kk++;
        if (r.kind === "合同会社") c.gk++;
        counts.set(code, c);
        dates.push(r.assignmentDate);
      }
    }
    if (!counts.size) throw new Error("no new registrations in the last 14 days");
    dates.sort();
    const first = dates[0];
    const last = dates.at(-1) as string;

    return compact(
      PREFECTURES.map(([prefecture, capital], i) => {
        const c = counts.get(i + 1);
        const at = ctx.gaz.city(capital, "JP");
        if (!c || !at) return undefined;
        return point(at.lon, at.lat, {
          title: prefecture,
          value: c.all,
          label: `${c.all} new`,
          time: `${last}T00:00:00+09:00`,
          url: "https://www.houjin-bangou.nta.go.jp/",
          extra: { period: `${first} to ${last}`, stock_companies: c.kk, llcs: c.gk },
        });
      }),
    );
  },
});
