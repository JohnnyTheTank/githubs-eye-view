import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const VEHICLE: Record<string, string> = { Autoturisme: "cars", Camioane: "trucks", Autocare: "coaches" };

export default defineSource({
  id: "romania-border-waits",
  name: "Border waiting times (Romania)",
  repo: "gov2-ro/prometeu",
  category: "transport",
  theme: "transit",
  description: "The longest current wait at a Romanian road border crossing, from the border police.",
  unit: "minutes",
  color: "#e6a0ff",
  license: "EUPL-1.2",
  async collect(ctx) {
    const rows = parseCsv(
      await ctx.text(ctx.raw(this.repo, "main", "data/politia-de-frontiera/trafic-frontiere-map.csv")),
      ",",
    );
    if (!rows.length || !("Denumire" in rows[0]) || !("Timp" in rows[0])) {
      throw new Error("trafic-frontiere-map.csv: unexpected columns");
    }
    const crossings = new Map<string, { lon: string; lat: string; max: number; waits: Record<string, number> }>();
    for (const r of rows) {
      const minutes = num(r.Timp);
      if (minutes === undefined) continue;
      const c = crossings.get(r.Denumire) ?? { lon: r.Longitude, lat: r.Latitude, max: 0, waits: {} };
      const way = r.Sens === "Intrare" ? "entry" : "exit";
      c.waits[`${VEHICLE[r["Tip vehicul"]] ?? r["Tip vehicul"]}_${way}`] = minutes;
      c.max = Math.max(c.max, minutes);
      crossings.set(r.Denumire, c);
    }
    return compact(
      [...crossings].map(([name, c]) =>
        point(c.lon, c.lat, {
          title: name,
          value: c.max,
          label: `${c.max} min`,
          url: "https://www.politiadefrontiera.ro/ro/traficonline",
          extra: c.waits,
        }),
      ),
    );
  },
});
