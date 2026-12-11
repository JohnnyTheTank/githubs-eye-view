import { compact, defineSource, point } from "../lib/define.ts";
import { packedDegMin, parseDegMinString } from "../lib/geo.ts";

/** "11/19/26" (MM/DD/YY) → "2026-11-19" */
function usDate(s: unknown): string | undefined {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(String(s ?? "").trim());
  return m ? `20${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : undefined;
}

/** Prefer the "23 19'W" string; fall back to the packed number (-2319 = 23°19'W). */
function coord(dms: unknown, packed: unknown): number | undefined {
  if (typeof dms === "string" && dms.trim()) {
    const v = parseDegMinString(dms);
    if (v !== undefined) return v;
  }
  return typeof packed === "number" ? packedDegMin(packed) : undefined;
}

export default defineSource({
  id: "antarctic-icebergs",
  name: "Antarctic icebergs",
  repo: "Joel-hanson/Iceberg-locations",
  category: "nature",
  theme: "weather",
  description: "The last reported position of a large named Antarctic iceberg tracked by the U.S. National Ice Center.",
  color: "#bfefff",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "api/latest.json"));
    if (!Array.isArray(d?.icebergs)) throw new Error("latest.json has no icebergs array");
    return compact(
      d.icebergs.map((b: any) => {
        const lon = coord(b.dms_longitude, b.longitude);
        const lat = coord(b.dms_lattitude ?? b.dms_latitude, b.lattitude ?? b.latitude);
        const name = String(b.iceberg ?? "").toUpperCase();
        return point(lon, lat, {
          title: `Iceberg ${name}`,
          label: name,
          time: usDate(b.recent_observation),
          extra: { position: `${b.dms_lattitude ?? ""} ${b.dms_longitude ?? ""}`.trim() || null },
        });
      }),
    );
  },
});
