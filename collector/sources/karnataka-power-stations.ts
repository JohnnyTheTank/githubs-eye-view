import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Station as the load despatch centre writes it → [name, lon, lat]. Approximate station sites, entered by hand
 * from general geographic knowledge of the dam or plant location (the page itself has no coordinates).
 */
const STATIONS: Record<string, [string, number, number]> = {
  RTPS: ["Raichur thermal power station", 77.34, 16.35],
  BTPS: ["Ballari thermal power station", 76.72, 15.2],
  YTPS: ["Yeramarus thermal power station", 77.36, 16.29],
  SHARAVATHI: ["Sharavathi hydro plant", 74.77, 14.22],
  NAGJHARI: ["Nagjhari hydro plant", 74.55, 15.13],
  VARAHI: ["Varahi hydro plant", 74.95, 13.66],
  KADRA: ["Kadra hydro plant", 74.35, 14.9],
  JOG: ["Mahatma Gandhi (Jog) hydro plant", 74.81, 14.23],
  SUPA: ["Supa dam hydro plant", 74.53, 15.28],
  SHIVASAMUDRA: ["Shivanasamudra hydro plant", 77.17, 12.3],
  ALMATTI: ["Almatti dam hydro plant", 75.89, 16.33],
  BHADRA: ["Bhadra dam hydro plant", 75.64, 13.7],
  UPCL: ["Udupi coal power plant", 74.8, 13.17],
  YCCP: ["Yelahanka gas power plant", 77.59, 13.1],
};

export default defineSource({
  id: "karnataka-power-stations",
  name: "Karnataka power station output",
  repo: "thejeshgn/karnataka-eletricity-generation",
  category: "infrastructure",
  theme: "energy",
  description:
    "Electricity a large power station in Karnataka is generating at the latest reading (state load despatch).",
  unit: "MW",
  color: "#ff8a5c",
  license: "unspecified",
  async collect(ctx) {
    const html = await ctx.text(ctx.raw(this.repo, "master", "karnataka-eletricity-generation.html"));
    // "11/12/2026 06:25", day first, Indian time.
    const m = html.match(/id="lbldate">(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)</);
    if (!m) throw new Error("no reading time on the page");
    const time = new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:00+05:30`);
    if (!(Date.now() - time.getTime() < 3 * 86_400_000)) throw new Error(`stale: ${time.toISOString()}`);
    const out = compact(
      [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((row) => {
        // Columns: station, installed MW, current MW, then one column per unit.
        const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) =>
          c[1].replace(/<[^>]+>/g, "").trim(),
        );
        const station = STATIONS[cells[0] ?? ""];
        const mw = num(cells[2]);
        if (!station || mw === undefined) return undefined;
        return point(station[1], station[2], {
          title: station[0],
          value: mw,
          label: `${mw} MW`,
          time: time.toISOString(),
          url: `https://github.com/${this.repo}`,
          extra: { installed_mw: num(cells[1]) ?? null },
        });
      }),
    );
    if (out.length < 8) throw new Error(`only ${out.length} stations found`);
    return out;
  },
});
