import { compact, defineSource, point } from "../lib/define.ts";

interface Row {
  st: string;
  name: string;
  cur: number;
  ly?: number;
  pct_normal?: number;
}

export default defineSource({
  id: "us-cotton-harvest",
  name: "Cotton ginned this season (US)",
  repo: "BMR-Com/cotton-crop-progress",
  category: "nature",
  theme: "environment",
  description: "Bales of cotton ginned so far this season in a US cotton-growing state.",
  unit: "bales",
  color: "#f5f1d6",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ crop_year?: number; ginnings?: { date: string; table: Row[] } }>(
      ctx.raw(this.repo, "main", "docs/data/crop.json"),
    );
    if (!Array.isArray(d.ginnings?.table)) throw new Error("crop.json: no ginnings table");
    const { date, table } = d.ginnings;
    return compact(
      table.map((r) => {
        const st = ctx.gaz.usState(r.st);
        if (!st || !(r.cur > 0)) return undefined;
        const bales = Math.round(r.cur);
        return point(st.lon, st.lat, {
          title: `${st.name} cotton`,
          value: bales,
          label: `${bales.toLocaleString("en-US")} bales`,
          time: `${date}T12:00:00Z`,
          url: "https://github.com/BMR-Com/cotton-crop-progress",
          extra: {
            bales_ginned: bales,
            same_date_last_year: r.ly ? Math.round(r.ly) : null,
            season: d.crop_year ?? null,
          },
        });
      }),
    );
  },
});
