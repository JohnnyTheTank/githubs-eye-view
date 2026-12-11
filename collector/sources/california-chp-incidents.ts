import { XMLParser } from "fast-xml-parser";
import { compact, defineSource, point } from "../lib/define.ts";

const arr = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const text = (v: unknown) =>
  String(v ?? "")
    .replace(/^"|"$/g, "")
    .trim();

export default defineSource({
  id: "california-chp-incidents",
  name: "California Highway Patrol incidents",
  repo: "carbonphyber/watch-california-highway-patrol-incidents",
  category: "transport",
  theme: "transit",
  description: "A crash, hazard or other incident the California Highway Patrol had open at the latest scrape.",
  color: "#ffa23a",
  license: "MIT",
  async collect(ctx) {
    const xml = await ctx.text(ctx.raw(this.repo, "main", "data/chp-incidents-raw.xml"));
    const doc = new XMLParser({ ignoreAttributes: false, parseTagValue: false }).parse(xml);
    const logs = arr<any>(doc.State?.Center).flatMap((c) => arr<any>(c.Dispatch).flatMap((d) => arr<any>(d.Log)));
    return compact(
      logs.map((l) => {
        // "41646196:122535237" is latitude:longitude in millionths, west positive.
        const [lat, lon] = text(l.LATLON).split(":").map(Number);
        if (!lat || !lon) return undefined;
        const type = text(l.LogType).replace(/^[0-9A-Z]{2,6}-/, "");
        // Calls about a person (missing, abducted) are not traffic.
        if (/missing|amber|silver|abduct/i.test(type)) return undefined;
        // Only road names are kept: a house number would give away somebody's address.
        // Free-text call details are never read.
        const where = text(l.Location);
        const road = /^\d+\s/.test(where) ? "" : where;
        const logTime = text(l.LogTime);
        const m = logTime.match(/^(\w{3}) +(\d+) (\d{4}) +(\d+):(\d\d)([AP])M$/);
        return point(-lon / 1e6, lat / 1e6, {
          title: road ? `${type}: ${road}` : `${type} (${text(l.Area)})`,
          label: type,
          // Local Californian time, so no zone is attached.
          time: m
            ? `${m[3]}-${String("JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(m[1]) / 3 + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}T${String((Number(m[4]) % 12) + (m[6] === "P" ? 12 : 0)).padStart(2, "0")}:${m[5]}:00-08:00`
            : undefined,
          extra: { type, area: text(l.Area) || null, reported_local_time: logTime || null },
        });
      }),
    );
  },
});
