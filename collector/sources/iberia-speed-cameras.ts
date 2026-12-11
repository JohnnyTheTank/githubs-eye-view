import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "iberia-speed-cameras",
  name: "Speed cameras (Spain and Portugal)",
  repo: "FoxAstur/atalaya-datos",
  category: "transport",
  theme: "transit",
  description: "A fixed or average-speed camera published by a Spanish or Portuguese road authority or city.",
  unit: "km/h limit",
  color: "#ff8f8f",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "datos/radares.json"));
    if (!Array.isArray(d?.puntos)) throw new Error("radares.json: no puntos");
    // Only official lists; the cameras copied from OpenStreetMap and the mobile control zones stay out.
    const OFFICIAL = new Set(["DGT", "SCT", "AUTONOMICA", "AYUNTAMIENTO"]);
    return compact(
      d.puntos.map((p: any) => {
        if ((p.t !== "RADAR_FIJO" && p.t !== "RADAR_TRAMO") || !OFFICIAL.has(p.f)) return undefined;
        const limit = num(p.v);
        const kind = p.t === "RADAR_TRAMO" ? "Average-speed section" : "Fixed speed camera";
        return point(p.lo, p.la, {
          title: p.c ? `${kind}: ${p.c}${p.pk !== undefined ? ` km ${p.pk}` : ""}` : kind,
          value: limit,
          label: limit ? `${limit} km/h` : kind,
          url: "https://github.com/FoxAstur/atalaya-datos",
          extra: { municipality: p.mu ?? null, province: p.pr ?? null, published_by: p.src ?? null },
        });
      }),
    );
  },
});
