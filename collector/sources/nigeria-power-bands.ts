import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

/** State capitals [lon, lat], from well-known city coordinates. */
const STATES: Record<string, [number, number]> = {
  ABIA: [7.486, 5.525],
  ADAMAWA: [12.495, 9.204],
  "AKWA IBOM": [7.912, 5.038],
  ANAMBRA: [7.074, 6.21],
  BAUCHI: [9.844, 10.314],
  BAYELSA: [6.264, 4.925],
  BENUE: [8.539, 7.734],
  BORNO: [13.151, 11.833],
  "CROSS RIVER": [8.327, 4.958],
  DELTA: [6.733, 6.198],
  EBONYI: [8.114, 6.325],
  EDO: [5.627, 6.335],
  EKITI: [5.221, 7.621],
  ENUGU: [7.499, 6.452],
  FCT: [7.495, 9.058],
  GOMBE: [11.167, 10.29],
  IMO: [7.035, 5.485],
  JIGAWA: [9.35, 11.756],
  KADUNA: [7.44, 10.511],
  KANO: [8.517, 12.002],
  KATSINA: [7.601, 12.989],
  KEBBI: [4.199, 12.45],
  KOGI: [6.74, 7.802],
  KWARA: [4.55, 8.497],
  LAGOS: [3.379, 6.524],
  NASARAWA: [8.515, 8.494],
  NIGER: [6.557, 9.614],
  OGUN: [3.35, 7.147],
  ONDO: [5.195, 7.25],
  OSUN: [4.556, 7.767],
  OYO: [3.947, 7.378],
  PLATEAU: [8.892, 9.897],
  RIVERS: [7.01, 4.815],
  SOKOTO: [5.248, 13.062],
  TARABA: [11.36, 8.894],
  YOBE: [11.961, 11.747],
  ZAMFARA: [6.66, 12.17],
};

export default defineSource({
  id: "nigeria-power-bands",
  name: "Nigeria's best-supplied power lines",
  repo: "Godzilla-lab/naija-grid",
  category: "infrastructure",
  theme: "energy",
  description:
    "Share of a Nigerian state's listed electricity feeders in Band A, which promises at least 20 hours of power a day.",
  unit: "% of feeders in Band A",
  color: "#a3e635",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/clean/feeders.csv")));
    if (!rows.length || !("latest_band" in rows[0]) || !("last_seen" in rows[0])) {
      throw new Error("feeders.csv: unexpected columns");
    }
    const newest =
      rows
        .map((r) => r.last_seen)
        .sort()
        .at(-1) ?? "";
    // Feeders listed in one of the last three monthly orders.
    const [y, m] = newest.split("-").map(Number);
    const from = new Date(Date.UTC(y, m - 3, 1)).toISOString().slice(0, 7);
    const states = new Map<string, { order: string; bands: Record<string, number> }>();
    for (const r of rows) {
      if (r.last_seen < from || !STATES[r.state] || !r.latest_band) continue;
      const s = states.get(r.state) ?? { order: r.last_seen, bands: {} };
      s.bands[r.latest_band] = (s.bands[r.latest_band] ?? 0) + 1;
      if (r.last_seen > s.order) s.order = r.last_seen;
      states.set(r.state, s);
    }
    return compact(
      [...states].map(([state, { order, bands }]) => {
        const total = Object.values(bands).reduce((a, b) => a + b, 0);
        // A handful of feeders says nothing about a state.
        if (total < 10) return undefined;
        const share = Math.round((1000 * (bands.A ?? 0)) / total) / 10;
        const name = state === "FCT" ? "Abuja (FCT)" : state.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
        return point(STATES[state][0], STATES[state][1], {
          title: name,
          value: share,
          label: `${share}% of feeders in Band A`,
          time: new Date(`${order}-01`).toISOString(),
          extra: {
            feeders: total,
            band_a: bands.A ?? 0,
            band_b: bands.B ?? 0,
            band_c: bands.C ?? 0,
            band_d: bands.D ?? 0,
            band_e: bands.E ?? 0,
            latest_order: order,
          },
        });
      }),
    );
  },
});
