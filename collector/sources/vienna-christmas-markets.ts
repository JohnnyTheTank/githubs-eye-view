import { compact, defineSource, point } from "../lib/define.ts";

/** "11/12/2026" (month first) → "2026-11-12" */
function isoDate(s: unknown): string | undefined {
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(String(s ?? ""));
  return m ? `${m[3]}-${m[1]}-${m[2]}` : undefined;
}

export default defineSource({
  id: "vienna-christmas-markets",
  name: "Christmas markets in Vienna",
  repo: "kramire/vienna-christmas-markets",
  category: "society",
  theme: "culture",
  description: "A Christmas or Advent market in Vienna that is open now or still to come this season.",
  color: "#2a9d8f",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "src/app/data.json"));
    if (!Array.isArray(list) || !list[0]?.coordinates) throw new Error("data.json: unexpected shape");
    const today = new Date().toISOString().slice(0, 10);
    // Out of season the layer is empty.
    return compact(
      list.map((m) => {
        const from = isoDate(m.start);
        const until = isoDate(m.end);
        if (!m.isActive || !from || !until || until < today) return undefined;
        return point(m.coordinates.lng, m.coordinates.lat, {
          title: m.name,
          label: from > today ? `opens ${from.slice(5)}` : `until ${until.slice(5)}`,
          url: String(m.website ?? "").startsWith("http") ? m.website : undefined,
          extra: {
            from,
            until,
            address: m.address || null,
            public_transport: Array.isArray(m.transportation) ? m.transportation.join(", ") : null,
          },
        });
      }),
    );
  },
});
