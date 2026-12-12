import { compact, defineSource, MAX_FEATURES, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

const PLACEMARK_RE =
  /<Placemark>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>[\s\S]*?<\/Placemark>/g;

export default defineSource({
  id: "hong-kong-motorcycle-parking",
  name: "Motorcycle parking (Hong Kong)",
  repo: "wingyeung0317/-HKMP-KML-Google-Maps-",
  category: "transport",
  theme: "transit",
  description: "An on-street motorcycle parking space in Hong Kong from the Transport Department's HKeMobility feed.",
  color: "#60a5fa",
  license: "HKeMobility / Transport Department HK open data; repo AGPL-3.0",
  cadence: "daily",
  async collect(ctx) {
    const kml = await ctx.text(ctx.raw(this.repo, "Automatic", "motorcycleParking.kml"));
    const items: { name: string; lon: string; lat: string; key: string }[] = [];
    let match: RegExpExecArray | null = PLACEMARK_RE.exec(kml);
    while (match !== null) {
      const name = match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
      const [lon, lat] = match[2].trim().split(",");
      if (lon && lat) {
        items.push({ name: name || "Motorcycle parking", lon, lat, key: `${lon},${lat}` });
      }
      match = PLACEMARK_RE.exec(kml);
    }
    if (items.length === 0) throw new Error("No placemarks found in motorcycleParking.kml");
    const chosen = sampleByKey(items, MAX_FEATURES, (x) => x.key);
    return compact(
      chosen.map((x) =>
        point(x.lon, x.lat, {
          title: x.name,
          key: x.key,
        }),
      ),
    );
  },
});
