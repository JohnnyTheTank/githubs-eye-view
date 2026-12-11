import { compact, defineSource, point } from "../lib/define.ts";

interface Row {
  item: string;
  price?: number;
  head?: number;
  chg_yr?: number | null;
}
interface StateFile {
  meta: { state: string; id: string; through: string; states?: { id: string }[] };
  report?: { state?: { week?: [string, string]; rows?: Row[] } };
  prev?: { state?: { report?: { week?: [string, string]; rows?: Row[] } } };
}

const ITEM = "Steers 500-600";

export default defineSource({
  id: "us-cattle-auction-prices",
  name: "Cattle auction prices (US)",
  repo: "AgEconTools/cattleprices",
  category: "nature",
  theme: "environment",
  description: "The latest weekly auction price of a 500 to 600 pound steer calf in a US state.",
  unit: "$ per 100 lb",
  color: "#d8845f",
  license: "unspecified",
  async collect(ctx) {
    const load = (id: string) => ctx.json<StateFile>(ctx.raw(this.repo, "main", `data/${id}.json`));
    const first = await load("al");
    const ids = first.meta?.states?.map((s) => s.id);
    if (!ids?.length) throw new Error("al.json: no state list");
    const files = await Promise.all(ids.map((id) => (id === "al" ? first : load(id))));
    const pick = (rows?: Row[]) => rows?.find((r) => r.item === ITEM && r.price);
    return compact(
      files.map((f) => {
        const st = ctx.gaz.usState(f.meta.id);
        // Early in the week the new report can still be empty: fall back to the one before.
        const now = f.report?.state;
        const before = f.prev?.state?.report;
        const row = pick(now?.rows) ?? pick(before?.rows);
        if (!st || !row?.price) return undefined;
        const week = (pick(now?.rows) ? now?.week : before?.week) ?? [];
        return point(st.lon, st.lat, {
          title: `${f.meta.state} cattle auctions`,
          value: row.price,
          label: `$${row.price.toFixed(0)}`,
          time: `${f.meta.through}T12:00:00Z`,
          url: "https://github.com/AgEconTools/cattleprices",
          extra: {
            class: `${ITEM} lb`,
            price_per_100_lb: row.price,
            head_sold: row.head ?? null,
            change_on_year: row.chg_yr ?? null,
            week_from: week[0] ?? null,
          },
        });
      }),
    );
  },
});
