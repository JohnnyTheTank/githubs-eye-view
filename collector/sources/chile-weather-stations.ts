import { compact, defineSource, num, point } from "../lib/define.ts";

/** "24.1 °C" → 24.1 */
const reading = (v: unknown) => (typeof v === "string" ? num(v.split(" ")[0]) : undefined);

/** A few station names are UTF-8 that was read as Latin-1 upstream. */
const repair = (s: string) => (/Ã./.test(s) ? Buffer.from(s, "latin1").toString("utf8") : s);

export default defineSource({
  id: "chile-weather-stations",
  name: "Chile weather stations",
  repo: "JorgeUrra/clima-util-chile-data",
  category: "nature",
  theme: "weather",
  description: "Latest air temperature at an automatic weather station of Chile's weather service (MeteoChile).",
  unit: "°C",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/current-red-ema.json"));
    const stations = d?.data?.datosEstaciones;
    if (!Array.isArray(stations)) throw new Error("current-red-ema.json: no datosEstaciones");
    return compact(
      stations.map((s: any) => {
        // Readings are listed newest first; timestamps are UTC.
        const now = s.datos?.[0];
        const temp = reading(now?.temperatura);
        if (temp === undefined || temp < -80 || temp > 50) return undefined;
        const time = new Date(`${String(now.momento).replace(" ", "T")}Z`);
        if (!(time.getTime() >= Date.now() - 2 * 86_400_000)) return undefined;
        return point(s.estacion.longitud, s.estacion.latitud, {
          title: repair(String(s.estacion.nombreEstacion)),
          value: temp,
          label: `${temp} °C`,
          time: time.toISOString(),
          extra: {
            humidity_pct: reading(now.humedadRelativa) ?? null,
            rain_24h_mm: reading(now.aguaCaida24Horas) ?? null,
            wind_kt: reading(now.fuerzaDelVientoPromedio10Minutos) ?? null,
            altitude_m: num(s.estacion.altura) ?? null,
          },
        });
      }),
    );
  },
});
