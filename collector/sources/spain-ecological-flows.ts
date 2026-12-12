import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "Asensio94/caudal-ecologico";
const BASINS = ["cantabrico", "guadalquivir", "guadiana", "jucar"];

export default defineSource({
  id: "spain-ecological-flows",
  name: "Spanish rivers vs. legal minimum flow",
  repo: REPO,
  category: "nature",
  theme: "environment",
  description: "Latest daily river flow at a Spanish gauge as a share of the legal ecological minimum for the month.",
  unit: "% of legal minimum",
  color: "#2ee6d6",
  license:
    "CC BY 4.0 (compiled data), sources: SAIH/SIRA of the Júcar, Guadiana, Cantábrico and Guadalquivir river basin authorities (attribution required); code MIT",
  async collect(ctx) {
    const file = (path: string) => ctx.text(ctx.raw(REPO, "main", path));
    const stations = parseCsv(await file("data/stations.csv"), ",");
    const required = new Map<string, Record<string, string>>();
    for (const basin of BASINS) {
      for (const r of parseCsv(await file(`data/requirements/${basin}.csv`), ",")) {
        // The drought regime only applies when declared; compare against the ordinary one.
        if (r.regime === "ordinary") required.set(r.station_id!, r);
      }
    }
    const since = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
    const out = await Promise.all(
      stations.map(async (s) => {
        const req = required.get(s.station_id!);
        if (!req) return undefined;
        const text = await file(`data/flows/${s.station_id}.csv`).catch(() => undefined);
        if (!text) return undefined;
        const rows = parseCsv(tailCsv(text, 20), ",");
        const last = rows.filter((r) => num(r.q_mean) !== undefined && r.date! >= since).at(-1);
        if (!last) return undefined;
        const flow = num(last.q_mean)!;
        const min = num(req[`m${last.date!.slice(5, 7)}`]);
        if (min === undefined || min <= 0 || flow < 0) return undefined;
        const share = Math.round((flow / min) * 100);
        return point(s.lon, s.lat, {
          title: `${s.river}: ${s.name}`,
          value: share,
          label: share < 100 ? `Below minimum (${share} %)` : `${share} % of minimum`,
          time: last.date,
          extra: { basin: s.basin ?? null, flow_m3s: flow, legal_minimum_m3s: min },
        });
      }),
    );
    return compact(out);
  },
});
