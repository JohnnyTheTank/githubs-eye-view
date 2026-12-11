import { compact, defineSource, point } from "../lib/define.ts";

const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export default defineSource({
  id: "tucuman-duty-pharmacies",
  name: "Pharmacies on duty in Tucumán",
  repo: "Matoma1607/bot-farmacias-tucuman",
  category: "society",
  theme: "health",
  description: "A pharmacy in the Argentine province of Tucumán that is on 24-hour duty today.",
  color: "#74c69d",
  license: "unspecified",
  async collect(ctx) {
    const [duty, coords] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "farmacias_turno.json")),
      ctx.json<Record<string, any>>(ctx.raw(this.repo, "main", "coordenadas_farmacias.json")),
    ]);
    const [d, m, y] = String(duty?.fecha).split("/");
    if (!duty?.localidades || !y) throw new Error("farmacias_turno.json: unexpected shape");
    const date = `${y}-${m}-${d}`;
    if (Date.now() - Date.parse(date) > 4 * 86_400_000) throw new Error("farmacias_turno.json: out of date");
    // The position cache is keyed "name|address|town"; its own spelling is compared without accents or dots.
    const known = new Map<string, any>();
    for (const c of Object.values(coords)) known.set(`${key(c.nombre)}|${key(c.localidad)}`, c);
    const features = compact(
      Object.entries<any[]>(duty.localidades).flatMap(([town, list]) =>
        list.map((p) => {
          const c = known.get(`${key(p.nombre)}|${key(town)}`);
          if (!c) return undefined;
          return point(c.lon, c.lat, {
            title: `Farmacia ${p.nombre}`,
            label: "on duty",
            time: date,
            url: duty.fuente,
            extra: {
              town,
              address: p.direccion ?? null,
              phone: p.telefono ?? null,
              position: c.aproximada ? "approximate" : null,
              duty: duty.turno ?? null,
            },
          });
        }),
      ),
    );
    if (features.length < 5) throw new Error("farmacias_turno.json: hardly any pharmacy could be placed");
    return features;
  },
});
