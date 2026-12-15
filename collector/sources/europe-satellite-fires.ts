import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, MAX_FEATURES, num, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

interface ViirsRow {
  latitude?: string;
  longitude?: string;
  acq_date?: string;
  acq_time?: string;
  satellite?: string;
  confidence?: string;
  frp?: string;
  daynight?: string;
}

function viirsTime(date?: string, hhmm?: string): string | undefined {
  if (!date) return undefined;
  const t = (hhmm ?? "0000").padStart(4, "0");
  return `${date}T${t.slice(0, 2)}:${t.slice(2, 4)}:00Z`;
}

export default defineSource({
  id: "europe-satellite-fires",
  name: "Fire hotspots in Europe (VIIRS)",
  repo: "gjrichter/data",
  category: "nature",
  theme: "hazards",
  description: "A heat source in Europe seen by NASA's VIIRS satellite during the past 7 days.",
  color: "#ff3b1f",
  unit: "MW FRP",
  license: "NASA FIRMS open data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "master", "J1_VIIRS_C2_Europe_7d.csv"));
    const rows = parseCsv<ViirsRow>(csv);
    const chosen = sampleByKey(rows, MAX_FEATURES, (r) => `${r.acq_date}:${r.acq_time}:${r.latitude},${r.longitude}`);
    return compact(
      chosen.map((r) => {
        const frp = num(r.frp);
        return point(r.longitude, r.latitude, {
          title: `VIIRS fire hotspot (${r.acq_date || "recent"})`,
          value: frp,
          label: frp !== undefined ? `${frp.toFixed(1)} MW FRP` : undefined,
          time: viirsTime(r.acq_date, r.acq_time),
          key: `${r.acq_date}:${r.acq_time}:${r.latitude},${r.longitude}`,
          extra: {
            frp_mw: frp ?? null,
            satellite: r.satellite ?? null,
            confidence: r.confidence ?? null,
            daynight: r.daynight ?? null,
          },
        });
      }),
    );
  },
});
