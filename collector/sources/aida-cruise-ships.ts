import { XMLParser } from "fast-xml-parser";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "aida-cruise-ships",
  name: "AIDA cruise ships",
  repo: "jtepe/aida-ship-locations",
  category: "transport",
  theme: "ships",
  description: "Latest reported position of every AIDA Cruises ship, with speed and weather on board.",
  unit: "knots",
  color: "#ff4f8b",
  license: "unspecified",
  async collect(ctx) {
    const xml = await ctx.text(ctx.raw(this.repo, "main", "aida.de-webcam-shippositions.xml"));
    const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" }).parse(xml);
    const ships = doc?.aidashipmap?.ship;
    if (!ships) throw new Error("no <ship> elements");
    const list: any[] = Array.isArray(ships) ? ships : [ships];
    return compact(
      list.map((s) => {
        const d = s.data ?? {};
        const speed = num(d.speed);
        return point(d.longitude, d.latitude, {
          title: s.ShipName,
          value: speed !== undefined ? Math.max(0, speed) : undefined,
          label: speed !== undefined ? `${Math.max(0, speed)} kn` : undefined,
          time: d.timestamp ? new Date(d.timestamp).toISOString() : undefined,
          extra: {
            course: num(d.course) ?? null,
            water_temp_c: num(d.waterTemperature) ?? null,
            air_temp_c: num(d.airTemperature) ?? null,
            wind_speed: num(d.windSpeed) ?? null,
            wind_from: d.windAngle ?? null,
          },
        });
      }),
    );
  },
});
