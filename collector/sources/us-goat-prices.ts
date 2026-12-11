import { compact, defineSource, point } from "../lib/define.ts";

interface Row {
  id: string;
  price?: number | null;
  head?: number;
  pct_yr?: number | null;
}
interface StateFile {
  meta: { state: string; id: string; through: string; states?: { id: string }[] };
  report?: { state?: { rows?: Row[] } };
}

/** Slaughter kids, selection 1, by weight class: the most traded goat class. */
const CLASSES = ["kids|1|50-60", "kids|1|60-70", "kids|1|40-50", "kids|1|70-80"];

export default defineSource({
  id: "us-goat-prices",
  name: "Goat auction prices (US)",
  repo: "AgEconTools/sheepgoatprices",
  category: "nature",
  theme: "environment",
  description: "The latest auction price of a young slaughter goat in a US state.",
  unit: "$ per 100 lb",
  color: "#c9b8ff",
  license: "unspecified",
  async collect(ctx) {
    const load = (id: string) => ctx.json<StateFile>(ctx.raw(this.repo, "main", `data/goats_${id}.json`));
    const first = await load("tx");
    const ids = first.meta?.states?.map((s) => s.id);
    if (!ids?.length) throw new Error("goats_tx.json: no state list");
    const files = await Promise.all(ids.map((id) => (id === "tx" ? first : load(id))));
    return compact(
      files.map((f) => {
        const st = ctx.gaz.usState(f.meta.id);
        const rows = f.report?.state?.rows ?? [];
        const row = CLASSES.map((c) => rows.find((r) => r.id === c && r.price)).find(Boolean);
        if (!st || !row?.price) return undefined;
        const weight = row.id.split("|")[2];
        return point(st.lon, st.lat, {
          title: `${f.meta.state} goat auctions`,
          value: row.price,
          label: `$${row.price.toFixed(0)}`,
          time: `${f.meta.through}T12:00:00Z`,
          url: "https://github.com/AgEconTools/sheepgoatprices",
          extra: {
            weight_lb: weight,
            price_per_100_lb: row.price,
            head_sold: row.head ?? null,
            change_on_year_pct: row.pct_yr ?? null,
          },
        });
      }),
    );
  },
});
