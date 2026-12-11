import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** State → capital city used as the dot's position. */
const CAPITALS: Record<string, string> = {
  Johor: "Johor Bahru",
  Kedah: "Alor Setar",
  Kelantan: "Kota Bharu",
  Melaka: "Malacca",
  "Negeri Sembilan": "Seremban",
  Pahang: "Kuantan",
  Perak: "Ipoh",
  Perlis: "Kangar",
  "Pulau Pinang": "George Town",
  Sabah: "Kota Kinabalu",
  Sarawak: "Kuching",
  Selangor: "Shah Alam",
  Terengganu: "Kuala Terengganu",
  "W.P. Kuala Lumpur": "Kuala Lumpur",
  "W.P. Labuan": "Labuan",
  "W.P. Putrajaya": "Putrajaya",
};

export default defineSource({
  id: "malaysia-grocery-basket",
  name: "Grocery basket cost in Malaysia",
  repo: "Faryaan-Khan/nasi-lemak-index",
  category: "society",
  theme: "economy",
  description:
    "Cost of the same weekly family grocery basket in a Malaysian state, from the government's PriceCatcher records.",
  unit: "MYR per basket",
  color: "#7ee8a2",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/marts/basket_cost_state_week.csv"))).filter(
      (r) => r.basket === "Family weekly",
    );
    const week = rows
      .map((r) => r.week_start)
      .sort()
      .at(-1);
    if (!week || !(Date.now() - Date.parse(week) < 21 * 86_400_000)) throw new Error(`stale: last week ${week}`);
    return compact(
      rows
        .filter((r) => r.week_start === week)
        .map((r) => {
          const capital = CAPITALS[r.state];
          const cost = num(r.basket_cost);
          const at = capital ? ctx.gaz.city(capital, "MY") : undefined;
          if (!at || cost === undefined) return undefined;
          return point(at.lon, at.lat, {
            title: `Grocery basket · ${r.state}`,
            value: cost,
            label: `RM ${cost.toFixed(2)}`,
            time: `${week}T00:00:00+08:00`,
            url: "https://open.dosm.gov.my/data-catalogue/pricecatcher",
            extra: { week_starting: week, items: num(r.items_priced) ?? null },
          });
        }),
    );
  },
});
