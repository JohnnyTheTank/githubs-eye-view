import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

/** Polish wall-clock time ("2026-12-11T08:30:00") to an ISO time with the right offset. */
function warsaw(local: string): string {
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Warsaw", timeZoneName: "longOffset" })
    .formatToParts(new Date(`${local}Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  return `${local}${zone?.replace("GMT", "") || "+01:00"}`;
}

export default defineSource({
  id: "poznan-power-outages",
  name: "Power cuts around Poznań",
  repo: "theundefined/enea-outages-map",
  category: "infrastructure",
  theme: "energy",
  description:
    "A street in the Poznań area where Enea reports a power cut, either running now or planned within a week.",
  color: "#ffc94d",
  license: "MIT",
  async collect(ctx) {
    const days: string[] = await ctx.json(ctx.raw(this.repo, "main", "docs/data/master_index.json"));
    const day = Array.isArray(days) ? [...days].sort().at(-1) : undefined;
    if (!day || !(Date.now() - Date.parse(day) < 4 * 86_400_000)) throw new Error(`stale: newest day ${day}`);
    const d = await ctx.json(ctx.raw(this.repo, "main", `docs/data/outages_${day}.json`));
    if (!Array.isArray(d.outages)) throw new Error("no outages list");
    // Unknown times are written as the words "Brak danych".
    const time = (t: unknown) => (typeof t === "string" && /^\d{4}-\d\d-\d\dT/.test(t) ? warsaw(t) : undefined);
    const now = Date.now();
    const seen = new Set<string>();
    return compact<GeoFeature>(
      d.outages.map((o: any) => {
        const from = time(o.start_time);
        const until = time(o.end_time);
        if (until && Date.parse(until) < now) return undefined;
        if (from && Date.parse(from) > now + 7 * 86_400_000) return undefined;
        const key = `${o.lat},${o.lon},${o.start_time},${o.type}`;
        if (seen.has(key)) return undefined;
        seen.add(key);
        // First part of the geocoded address that is not a house number or postcode: the street or district.
        const area = String(o.geocoded_address ?? "")
          .split(",")
          .map((p) => p.trim())
          .find((p) => p && !/^\d/.test(p));
        const kind = o.type === "planned" ? "Planned power cut" : "Power failure";
        return point(o.lon, o.lat, {
          title: `${kind}: ${area ?? "Poznań area"}`,
          label: kind,
          time: from ?? d.last_update,
          url: "https://www.wylaczenia-eneaoperator.pl/",
          extra: {
            from: from?.replace("T", " ").slice(0, 16) ?? null,
            until: until?.replace("T", " ").slice(0, 16) ?? null,
          },
        });
      }),
    );
  },
});
