import { compact, defineSource, point } from "../lib/define.ts";

const title = (s: unknown): string =>
  String(s ?? "")
    .toLowerCase()
    .replace(/(^|[\s(/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export default defineSource({
  id: "ecuador-rain-emergencies",
  name: "Rain emergencies (Ecuador)",
  repo: "tefaceli/fenomeno_nino",
  category: "nature",
  theme: "hazards",
  description:
    "Floods, landslides and other rain emergencies recorded by Ecuador's risk management secretariat in the last two weeks.",
  color: "#ff5c8a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "alistate/data/out/alistate_eventos.geojson"));
    if (!Array.isArray(d.features)) throw new Error("alistate_eventos.geojson has no features");
    const since = Date.now() - 14 * 86_400_000;
    const recent = d.features.map((f: any) => f.properties).filter((p: any) => Date.parse(p?.fecha_iso) >= since);
    if (!recent.length) throw new Error("no events in the last 14 days");
    // Rounded to about 1 km, and without the free-text place names and household counts:
    // some events concern a single family's home.
    const coarse = (v: unknown) => (typeof v === "number" ? Math.round(v * 100) / 100 : v);
    return compact(
      recent.map((p: any) =>
        point(coarse(p.lon), coarse(p.lat), {
          title: `${p.evento} · ${title(p.canton)}, ${title(p.provincia)}`,
          label: p.causa || undefined,
          time: new Date(p.fecha_iso).toISOString(),
          extra: {
            event: p.evento ?? null,
            parish: p.parroquia ? title(p.parroquia) : null,
            status: p.status ?? null,
            road: p.estadoVia || null,
          },
        }),
      ),
    );
  },
});
