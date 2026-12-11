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
  id: "japan-gasoline-prices",
  name: "Japan petrol prices by prefecture",
  repo: "Linkup-Studio/gas-price-map",
  category: "society",
  theme: "economy",
  description: "Weekly average price of a litre of regular petrol in a Japanese prefecture (government survey).",
  unit: "JPY/litre",
  color: "#ff7f50",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    const regular = d.fuels?.regular;
    if (!regular?.prices) throw new Error("latest.json: no regular prices");
    if (!(Date.now() - Date.parse(regular.surveyDate) < 14 * 86_400_000))
      throw new Error(`stale: survey ${regular.surveyDate}`);
    return compact(
      PREFECTURES.map(([prefecture, capital], i) => {
        const code = String(i + 1).padStart(2, "0");
        const price = num(regular.prices[code]);
        const at = ctx.gaz.city(capital, "JP");
        if (price === undefined || !at) return undefined;
        const before = num(regular.prevPrices?.[code]);
        return point(at.lon, at.lat, {
          title: `Petrol · ${prefecture}`,
          value: price,
          label: `¥${price.toFixed(1)}/L`,
          time: `${regular.surveyDate}T00:00:00+09:00`,
          url: "https://www.enecho.meti.go.jp/statistics/petroleum_and_lpgas/pl007/",
          extra: {
            week_change_yen: before === undefined ? null : Math.round((price - before) * 10) / 10,
            diesel: num(d.fuels.diesel?.prices?.[code]) ?? null,
          },
        });
      }),
    );
  },
});
