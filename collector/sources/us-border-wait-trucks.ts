import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Commercial ports of entry on the US–Canada and US–Mexico borders, keyed by CBP port number.
 * Coordinates are approximate crossing locations (bridges / border stations) from well-known places.
 */
export const PORTS: Record<string, [number, number]> = {
  "070801": [-75.983, 44.347], // Alexandria Bay, Thousand Islands Bridge
  "300401": [-122.735, 49.004], // Blaine, Pacific Highway
  "300403": [-123.068, 49.002], // Point Roberts
  "090104": [-79.045, 43.153], // Lewiston Bridge
  "090101": [-78.905, 42.907], // Peace Bridge
  "011503": [-67.283, 45.188], // Calais
  "071201": [-73.452, 45.008], // Champlain
  "020901": [-72.091, 45.006], // Derby Line I-91
  "380001": [-83.074, 42.312], // Ambassador Bridge
  "380102": [-83.104, 42.289], // Gordie Howe International Bridge
  "380002": [-83.04, 42.328], // Detroit-Windsor Tunnel
  "021201": [-73.085, 45.014], // Highgate Springs
  "010601": [-67.786, 46.146], // Houlton
  "360401": [-93.402, 48.607], // International Falls
  "010401": [-70.397, 45.805], // Jackman
  "302301": [-122.485, 49.002], // Lynden
  L01901: [-68.326, 47.358], // Madawaska
  "070401": [-74.739, 44.991], // Massena
  "021101": [-71.794, 45.009], // Norton
  "070101": [-75.457, 44.733], // Ogdensburg
  "340101": [-97.238, 49.0], // Pembina
  "380201": [-82.424, 42.999], // Port Huron, Blue Water Bridge
  "380301": [-84.361, 46.507], // Sault Ste. Marie
  "300901": [-122.265, 49.002], // Sumas
  "331001": [-111.959, 48.998], // Sweetgrass
  "250201": [-114.728, 32.718], // Andrade
  "240215": [-106.451, 31.765], // El Paso, BOTA cargo facility
  "535503": [-97.738, 26.042], // Brownsville, Los Indios
  "535502": [-97.497, 25.893], // Brownsville, Veterans International
  "250301": [-115.388, 32.673], // Calexico East
  "240601": [-107.636, 31.784], // Columbus
  "230201": [-100.928, 29.327], // Del Rio
  "260101": [-109.56, 31.334], // Douglas
  "230302": [-100.508, 28.709], // Eagle Pass, Bridge II
  "240221": [-106.488, 31.758], // El Paso
  "240201": [-106.451, 31.765], // El Paso, Bridge of the Americas
  "240203": [-106.337, 31.673], // El Paso, Ysleta
  "230502": [-98.204, 26.077], // Pharr
  "230403": [-99.745, 27.7], // Laredo, Colombia Solidarity
  "230404": [-99.534, 27.6], // Laredo, World Trade Bridge
  "260201": [-112.817, 31.88], // Lukeville
  "240401": [-106.083, 31.425], // Tornillo, Marcelino Serna
  "260301": [-109.948, 31.334], // Naco
  "260402": [-110.974, 31.336], // Nogales, Mariposa
  "250602": [-116.937, 32.551], // Otay Mesa commercial
  "240301": [-104.373, 29.561], // Presidio
  "230901": [-97.95, 26.062], // Progreso
  "230701": [-98.802, 26.367], // Rio Grande City
  "231001": [-99.019, 26.405], // Roma
  "231002": [-99.019, 26.405], // Roma, Texas
  "260802": [-114.68, 32.49], // San Luis II
  "240801": [-106.679, 31.784], // Santa Teresa
  "250501": [-116.627, 32.577], // Tecate
};

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default defineSource({
  id: "us-border-wait-trucks",
  name: "US border wait times for trucks",
  repo: "Bfucil/freight-data",
  category: "transport",
  theme: "transit",
  description: "Current commercial-vehicle wait at each US–Canada and US–Mexico port of entry, from CBP.",
  unit: "minutes",
  color: "#ffa62b",
  license: "unspecified",
  async collect(ctx) {
    // Files are data/border/YYYY/MM/YYYY-MM-DD.csv (UTC); try today, then the days before.
    let text: string | undefined;
    for (let back = 0; back < 4 && !text; back++) {
      const day = ymd(new Date(Date.now() - back * 86_400_000));
      const path = `data/border/${day.slice(0, 4)}/${day.slice(5, 7)}/${day}.csv`;
      text = await ctx.text(ctx.raw(this.repo, "main", path)).catch(() => undefined);
    }
    if (!text) throw new Error("no border file in the last 4 days");
    const rows = parseCsv(text);
    if (!rows.length || !("port_number" in rows[0])) throw new Error("unexpected border CSV");
    const lastTs =
      rows
        .map((r) => r.ts_utc)
        .sort()
        .at(-1) ?? "";
    return compact(
      rows
        .filter((r) => r.ts_utc === lastTs)
        .map((r) => {
          const c = PORTS[r.port_number];
          if (!c) return undefined;
          const delay = num(r.std_delay_min);
          const crossing = r.crossing_name?.trim();
          return point(c[0], c[1], {
            title: `${r.port_name}${crossing && crossing.toLowerCase() !== r.port_name.toLowerCase() ? ` – ${crossing}` : ""}`,
            value: delay,
            label: delay !== undefined ? `${delay} min wait` : r.std_status || r.port_status,
            time: r.ts_utc,
            extra: {
              border: r.border,
              port_status: r.port_status,
              lane_status: r.std_status || null,
              lanes_open: num(r.std_lanes_open) ?? null,
              max_lanes: num(r.max_lanes) ?? null,
              fast_delay_min: num(r.fast_delay_min) ?? null,
            },
          });
        }),
    );
  },
});
