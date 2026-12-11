/**
 * Snapshots of Italy's national charging platform (Piattaforma Unica Nazionale, GSE/MASE) as logged by
 * evcharginglogtrento and its forks: one record per charging point (EVSE), condensed to one dot per site.
 * No written reuse terms were found for the data.
 */
import { compact, type GeoFeature, num, point, type SourceContext } from "../lib/define.ts";

interface Evse {
  stato_raw: string;
  real_time: boolean;
  cpo: string;
  indirizzo: string;
  citta: string;
  lat: number;
  lon: number;
  potenza_w: number;
  corrente: string;
}

export async function punSites(ctx: SourceContext, repo: string): Promise<GeoFeature[]> {
  const d = await ctx.json<{ generated_at: string; points: Evse[] }>(
    ctx.raw(repo, "main", "docs/evcharging_snapshot.json"),
  );
  if (!Array.isArray(d.points)) throw new Error("evcharging_snapshot.json: no points");
  if (!(Date.now() - Date.parse(d.generated_at) < 3 * 86_400_000)) {
    throw new Error(`evcharging_snapshot.json is stale (${d.generated_at})`);
  }

  const sites = new Map<string, Evse[]>();
  for (const p of d.points) {
    if (p.stato_raw === "REMOVED") continue;
    const key = `${p.lat.toFixed(4)}|${p.lon.toFixed(4)}`;
    const list = sites.get(key) ?? [];
    list.push(p);
    sites.set(key, list);
  }

  return compact(
    [...sites.values()].map((evses) => {
      const first = evses[0];
      const free = evses.filter((e) => e.stato_raw === "AVAILABLE").length;
      const maxKw = Math.max(...evses.map((e) => (num(e.potenza_w) ?? 0) / 1000));
      return point(first.lon, first.lat, {
        title: [first.indirizzo, first.citta].filter(Boolean).join(", "),
        value: free,
        label: `${free} of ${evses.length} free`,
        time: d.generated_at,
        url: "https://www.piattaformaunicanazionale.it/idr",
        extra: {
          operator: [...new Set(evses.map((e) => e.cpo))].join(", "),
          charging_points: evses.length,
          in_use: evses.filter((e) => e.stato_raw === "CHARGING").length,
          out_of_order: evses.filter((e) => ["OUTOFORDER", "INOPERATIVE"].includes(e.stato_raw)).length,
          strongest_plug_kw: maxKw || null,
          live_status: evses.some((e) => e.real_time),
        },
      });
    }),
  );
}
