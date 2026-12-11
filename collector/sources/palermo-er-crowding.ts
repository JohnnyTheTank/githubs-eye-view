import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Emergency departments with the coordinates from the repository's src/anagrafica.ts. */
const SITES: Record<string, { name: string; lon: number; lat: number }> = {
  "villa-sofia-adulti": { name: "Villa Sofia", lon: 13.3376, lat: 38.156 },
  "cervello-adulti": { name: "Cervello", lon: 13.3139, lat: 38.1545 },
  "cervello-pediatrico": { name: "Cervello (children)", lon: 13.3142, lat: 38.1547 },
  "civico-adulti": { name: "Civico", lon: 13.3561, lat: 38.1042 },
  "di-cristina-pediatrico": { name: "Di Cristina (children)", lon: 13.3548, lat: 38.1099 },
  "policlinico-adulti": { name: "Policlinico", lon: 13.3625, lat: 38.1045 },
  "ingrassia-adulti": { name: "Ingrassia", lon: 13.31, lat: 38.0933 },
  "buccheri-adulti": { name: "Buccheri La Ferla", lon: 13.3859, lat: 38.1059 },
};

export default defineSource({
  id: "palermo-er-crowding",
  name: "Emergency room crowding in Palermo",
  repo: "PalermoHub/ps_palermo",
  category: "society",
  theme: "health",
  description: "How full an emergency department in Palermo was at the latest reading in the daily archive.",
  unit: "% of places occupied",
  color: "#f43f5e",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const index = await ctx.json<{ giorni: { id: string; file: string }[] }>(
      ctx.raw(this.repo, "main", "dati/storico/indice.json"),
    );
    const day = [...(index.giorni ?? [])].sort((a, b) => b.id.localeCompare(a.id))[0];
    if (!day) throw new Error("indice.json: no days");
    if (!(Date.now() - Date.parse(day.id) < 4 * 86_400_000)) throw new Error(`archive stops at ${day.id}`);
    const latest = new Map<string, Record<string, string>>();
    for (const row of parseCsv(await ctx.text(ctx.raw(this.repo, "main", `dati/storico/${day.file}`)), ",")) {
      const prev = latest.get(row.ps_id);
      if (!prev || row.rilevato_utc > prev.rilevato_utc) latest.set(row.ps_id, row);
    }
    return compact(
      [...latest].map(([id, row]) => {
        const site = SITES[id];
        const raw = num(row.sovraff);
        const pct = raw === undefined ? undefined : Math.round(raw);
        if (!site || pct === undefined) return undefined;
        return point(site.lon, site.lat, {
          title: `${site.name} emergency room`,
          value: pct,
          label: `${pct}% occupied`,
          time: new Date(row.rilevato_utc).toISOString(),
          extra: {
            patients_waiting: num(row.in_attesa) ?? null,
            patients_total: num(row.totale) ?? null,
            places: num(row.posti) ?? null,
          },
        });
      }),
    );
  },
});
