import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

interface CamRow {
  id?: string;
  codice?: string;
  nome?: string;
  direzione?: string;
  url?: string;
  strada?: string;
  localita?: string;
  comune?: string;
  latitudine?: string;
  longitude?: string;
  timestamp?: string;
  veicoli?: string;
}

export default defineSource({
  id: "trentino-webcam-traffic",
  name: "Vehicles on Trentino road webcams",
  repo: "napo/veicoliviaggiareintrentino",
  category: "transport",
  theme: "transit",
  description:
    "A roadside webcam in Trentino, Italy with the number of vehicles counted in its latest frame (updated every five minutes).",
  color: "#38bdf8",
  unit: "vehicles",
  license: "Viaggiare in Trentino data; repo WTFPL",
  cadence: "daily",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "data/last_vehicles_on_trentino_webcams.csv"));
    const rows = parseCsv<CamRow>(csv);
    return compact(
      rows.map((r) => {
        const vehicles = num(r.veicoli);
        const title = [r.strada, r.localita || r.comune, r.direzione ? `→ ${r.direzione}` : undefined]
          .filter(Boolean)
          .join(" · ");
        const time = r.timestamp ? `${r.timestamp.replace(" ", "T")}Z` : undefined;
        return point(r.longitude, r.latitudine, {
          title: title || r.nome || `Camera ${r.codice ?? r.id ?? ""}`.trim(),
          value: vehicles,
          label: vehicles !== undefined ? `${vehicles} vehicle${vehicles === 1 ? "" : "s"}` : undefined,
          time,
          url: r.url && /^https?:\/\//.test(r.url) ? r.url : undefined,
          key: r.codice ?? r.id ?? r.nome,
          extra: {
            road: r.strada ?? null,
            municipality: r.comune ?? null,
            direction: r.direzione ?? null,
            vehicles: vehicles ?? null,
          },
        });
      }),
    );
  },
});
