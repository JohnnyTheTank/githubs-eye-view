import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "lithuania-fuel-prices",
  name: "Lithuania fuel prices",
  repo: "KurPilsi/kurpilsi-data",
  category: "society",
  theme: "economy",
  description:
    "Today's price of 95-octane petrol at a Lithuanian filling station, as reported to the Lithuanian Energy Agency.",
  unit: "€/litre",
  color: "#ffb347",
  license: "unspecified",
  async collect(ctx) {
    // One row per station and fuel; the Agency publishes nothing on weekends and holidays.
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/latest.json"));
    if (!Array.isArray(d.data)) throw new Error("latest.json: no data");
    const stations = new Map<string, any[]>();
    for (const r of d.data) {
      const key = `${r.company_name}|${r.address}|${r.latitude},${r.longitude}`;
      stations.set(key, [...(stations.get(key) ?? []), r]);
    }
    const out = compact(
      [...stations.values()].map((rows) => {
        const price = (fuel: string) => num(rows.find((r) => r.fuel_type === fuel)?.price);
        const petrol = price("benzinas_95");
        const s = rows[0];
        const day = String(s.submitted_at).slice(0, 10);
        if (petrol === undefined || petrol < 0.5 || petrol > 4) return undefined;
        if (!(Date.now() - Date.parse(day) < 10 * 86_400_000)) return undefined;
        return point(s.longitude, s.latitude, {
          title: `${s.gas_station_name || s.company_name}, ${s.municipality}`,
          value: petrol,
          label: `€${petrol.toFixed(3)} petrol`,
          time: day,
          url: "https://degalukainos.ena.lt/",
          extra: { diesel: price("dyzelinas") ?? null, lpg: price("snd") ?? null, company: s.company_name ?? null },
        });
      }),
    );
    if (out.length < 400) throw new Error(`only ${out.length} stations with a fresh price`);
    return out;
  },
});
