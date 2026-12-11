import { unzipSync } from "fflate";
import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS = 3;

/** VIINA's machine-coded event flags and what they mean. */
const FLAGS: Record<string, string> = {
  t_airstrike_b: "air strikes",
  t_artillery_b: "shelling",
  t_uav_b: "drones",
  t_firefight_b: "ground fighting",
  t_armor_b: "armour",
  t_airalert_b: "air alert",
  t_aad_b: "air defence",
  t_ied_b: "explosive devices",
  t_cyber_b: "cyber attack",
  t_civcas_b: "civilian casualties",
};

export default defineSource({
  id: "viina-ukraine-war-events",
  name: "Ukraine war incidents (VIINA)",
  repo: "zhukovyuri/VIINA",
  category: "society",
  theme: "security",
  description: "Places with war incidents reported by news media in the last three days of the invasion of Ukraine.",
  unit: "news reports (3 days)",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    // The zip files are stored with Git LFS, so they come from the media host.
    const year = new Date().getUTCFullYear();
    let bytes: Uint8Array | undefined;
    for (const y of [year, year - 1]) {
      try {
        bytes = await ctx.bytes(
          `https://media.githubusercontent.com/media/${this.repo}/main/Data/event_1pd_latest_${y}.zip`,
        );
        break;
      } catch (e) {
        if (y !== year) throw e;
      }
    }
    const file = Object.values(unzipSync(bytes as Uint8Array))[0];
    if (!file) throw new Error("VIINA: empty zip");
    const rows = parseCsv(new TextDecoder().decode(file), ",").filter((r) => /^\d{8}$/.test(r.date));
    const newest =
      rows
        .map((r) => r.date)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("VIINA: no dated rows");
    const iso = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    const since = new Date(Date.parse(iso(newest)) - (DAYS - 1) * 86_400_000).toISOString().slice(0, 10);

    const places = new Map<string, { r: Record<string, string>; reports: number; last: string; kinds: Set<string> }>();
    for (const r of rows) {
      if (iso(r.date) < since) continue;
      const key = r.geonameid || `${r.longitude},${r.latitude}`;
      const p = places.get(key) ?? { r, reports: 0, last: r.date, kinds: new Set<string>() };
      p.reports += num(r.n_reports) ?? 1;
      if (r.date > p.last) p.last = r.date;
      for (const [col, label] of Object.entries(FLAGS)) if (r[col] === "1") p.kinds.add(label);
      places.set(key, p);
    }
    return compact(
      [...places.values()]
        .sort((a, b) => b.reports - a.reports)
        .map(({ r, reports, last, kinds }) =>
          point(r.longitude, r.latitude, {
            title: [r.asciiname, r.ADM1_NAME].filter(Boolean).join(", ") || "Unnamed location",
            value: reports,
            label: `${reports} report${reports === 1 ? "" : "s"}`,
            time: iso(last),
            extra: {
              kinds: [...kinds].join(", ") || "unclassified",
              location_precision: r.GEO_PRECISION === "ADM1" ? "oblast" : "settlement or district",
            },
          }),
        ),
    );
  },
});
