import { unzipSync } from "fflate";
import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

/** Colour words used in the bulletin: "ALLERTA GIALLA" (yellow), "ARANCIONE" (orange), "ROSSA" (red). */
function level(text: unknown): number {
  const t = String(text ?? "").toUpperCase();
  if (t.includes("ROSSA")) return 3;
  if (t.includes("ARANCIONE")) return 2;
  return t.includes("GIALLA") ? 1 : 0;
}

const NAMES = ["no alert", "yellow alert", "orange alert", "red alert"];

export default defineSource({
  id: "italy-flood-alerts",
  name: "Flood and storm alerts (Italy)",
  repo: "pcm-dpc/DPC-Bollettini-Criticita-Idrogeologica-Idraulica",
  category: "nature",
  theme: "hazards",
  description:
    "Today's alert level for floods, landslides and storms in one of Italy's civil protection warning zones.",
  unit: "0 = none, 1 = yellow, 2 = orange, 3 = red",
  color: "#9d7bff",
  license: "unspecified",
  async collect(ctx) {
    // File names carry the issue time, so read it from the archive that always holds the latest bulletin.
    const zip = await ctx.bytes(ctx.raw(this.repo, "master", "files/all/latest_all.zip"));
    let stamp: string | undefined;
    unzipSync(zip, {
      filter: (f) => {
        stamp ??= /^(\d{8}_\d{4})_today\./.exec(f.name)?.[1];
        return false;
      },
    });
    if (!stamp) throw new Error("latest_all.zip has no *_today file");
    const fc = await ctx.json(ctx.raw(this.repo, "master", `files/geojson/${stamp}_today.json`));
    if (!Array.isArray(fc?.features)) throw new Error("bulletin is not a FeatureCollection");
    const issued = `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`;
    return compact(
      fc.features.map((f: any) => {
        const g = f.geometry;
        const rings: [number, number][][] =
          g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((p: [number, number][][]) => p[0]);
        const [lon, lat] = ringCentroid(rings.reduce((a, b) => (b.length > a.length ? b : a)));
        const p = f.properties;
        const v = level(p["Rappresentata nella mappa"]);
        return point(lon, lat, {
          title: p["Nome zona"],
          value: v,
          label: NAMES[v],
          time: issued,
          url: "https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/",
          extra: {
            flood_risk: NAMES[level(p["Per rischio idraulico"])],
            thunderstorm_risk: NAMES[level(p["Per rischio temporali"])],
            landslide_risk: NAMES[level(p["Per rischio idrogeologico"])],
          },
        });
      }),
    );
  },
});
