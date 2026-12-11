import { compact, defineSource, point } from "../lib/define.ts";

interface Row {
  state: string;
  resident_freshwater?: number | null;
  nonresident_freshwater?: number | null;
  resident_saltwater?: number | null;
  nonresident_saltwater?: number | null;
  official_url?: string;
}

export default defineSource({
  id: "us-fishing-licence-prices",
  name: "Fishing licence prices (US)",
  repo: "MichaelAPerry/fishing-license-prices",
  category: "society",
  theme: "economy",
  description: "What an adult resident pays for a yearly freshwater fishing licence in a US state.",
  unit: "US$",
  color: "#5aa9ff",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const url = (y: number) => ctx.raw(this.repo, "main", `data/fishing-license-prices-${y}.json`);
    // Next year's list appears in autumn; fall back to this year's.
    const d = await ctx.json<{ rows?: Row[]; last_checked?: string }>(url(year + 1)).catch(() => ctx.json(url(year)));
    if (!Array.isArray(d.rows)) throw new Error("licence price file has no rows");
    return compact(
      d.rows.map((r: Row) => {
        const st = ctx.gaz.usState(r.state);
        const price = r.resident_freshwater;
        if (!st || typeof price !== "number") return undefined;
        return point(st.lon, st.lat, {
          title: r.state,
          value: price,
          label: `$${price.toFixed(2)}`,
          time: d.last_checked ? `${d.last_checked}T12:00:00Z` : undefined,
          url: r.official_url,
          extra: {
            resident_freshwater: price,
            visitor_freshwater: r.nonresident_freshwater ?? null,
            resident_saltwater: r.resident_saltwater ?? null,
            visitor_saltwater: r.nonresident_saltwater ?? null,
          },
        });
      }),
    );
  },
});
