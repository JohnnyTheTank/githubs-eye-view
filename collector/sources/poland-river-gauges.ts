import { compact, defineSource, num, point } from "../lib/define.ts";

interface Reading {
  stacja: string;
  rzeka: string | null;
  wojewodztwo: string | null;
  lon: string;
  lat: string;
  stan_wody: string | null;
  stan_wody_data_pomiaru: string | null;
  stan_ostrzegawczy: string | null;
  stan_alarmowy: string | null;
  przeplyw: string | null;
}

export default defineSource({
  id: "poland-river-gauges",
  name: "River levels in Poland",
  repo: "AdamCofala/polish-hydro-data",
  category: "nature",
  theme: "weather",
  description:
    "Latest water level at a river gauge. Źródłem pochodzenia danych jest Instytut Meteorologii i Gospodarki Wodnej – Państwowy Instytut Badawczy; dane zostały przetworzone (source: IMGW-PIB, data processed).",
  unit: "cm",
  color: "#2dd4bf",
  license: "IMGW-PIB terms: free non-commercial use with attribution (repository: MIT)",
  async collect(ctx) {
    // Source of the data: IMGW-PIB public data service (danepubliczne.imgw.pl).
    const stations = await ctx.json<{ id: string }[]>(ctx.raw(this.repo, "master", "stations_list.json"));
    if (!Array.isArray(stations) || !stations.length) throw new Error("stations_list.json: no stations");
    const since = Date.now() - 3 * 86_400_000;
    const queue = stations.map((s) => s.id);
    const out: ReturnType<typeof point>[] = [];
    let failed = 0;
    // One history file per station, so read several at a time.
    const worker = async () => {
      for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
        let history: { data: Reading }[];
        try {
          history = await ctx.json(ctx.raw(this.repo, "master", `data/${id}.json`));
        } catch {
          failed++;
          continue;
        }
        const r = history.at(-1)?.data;
        const level = num(r?.stan_wody);
        if (!r || level === undefined || !r.stan_wody_data_pomiaru) continue;
        // IMGW gives the measurement time in UTC.
        const at = new Date(`${r.stan_wody_data_pomiaru.replace(" ", "T")}Z`);
        if (!(at.getTime() > since)) continue;
        const warning = num(r.stan_ostrzegawczy);
        const alarm = num(r.stan_alarmowy);
        const status =
          alarm !== undefined && level >= alarm
            ? "above alarm level"
            : warning !== undefined && level >= warning
              ? "above warning level"
              : "below warning level";
        out.push(
          point(r.lon, r.lat, {
            title: r.rzeka ? `${r.rzeka} at ${r.stacja}` : r.stacja,
            value: level,
            label: `${level} cm`,
            time: at.toISOString(),
            extra: {
              status: warning === undefined && alarm === undefined ? null : status,
              warning_level_cm: warning ?? null,
              alarm_level_cm: alarm ?? null,
              flow_m3_s: num(r.przeplyw) ?? null,
              voivodeship: r.wojewodztwo ?? null,
            },
          }),
        );
      }
    };
    await Promise.all(Array.from({ length: 12 }, worker));
    if (failed > stations.length / 10) throw new Error(`${failed} of ${stations.length} station files failed`);
    return compact(out);
  },
});
