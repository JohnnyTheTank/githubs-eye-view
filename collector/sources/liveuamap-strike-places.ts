import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 3;

/** The tracker labels its categories in Polish. */
const KINDS: Record<string, string> = {
  "Atak Dronów Kamikadze": "attack drone",
  "Bombardowanie Lotnicze (KAB / FAB)": "air bombing",
  "Działania Morskie / Drony Nawodne": "naval or sea drone",
  "Eksplozja / Detonacja": "explosion",
  "Incydent Bojowy": "combat incident",
  "Incydent Powietrzny / Naruszenie Granicy": "air incident or border violation",
  "Infrastruktura Krytyczna / Rafineria": "critical infrastructure",
  "Obrona Przeciwlotnicza (OPL)": "air defence",
  "Starcie Lądowe / Szturm": "ground fighting",
  "Uderzenie Balistyczne / Rakieta": "missile strike",
};

/** Place names the tracker writes in Polish; others are shown as written. */
const PLACES: Record<string, string> = {
  Kijów: "Kyiv",
  Charków: "Kharkiv",
  Dniepr: "Dnipro",
  Zaporoże: "Zaporizhzhia",
  Mikołajów: "Mykolaiv",
  Połtawa: "Poltava",
  Chersoń: "Kherson",
  Czerkasy: "Cherkasy",
  Kropywnycki: "Kropyvnytskyi",
  "Krzywy Róg": "Kryvyi Rih",
  Biełgorod: "Belgorod",
  Briańsk: "Bryansk",
  Donieck: "Donetsk",
  Lwów: "Lviv",
  "Strefa Gazy": "Gaza Strip",
  "Rostów nad Donem": "Rostov-on-Don",
  Warszawa: "Warsaw",
  "Obwód Królewiecki": "Kaliningrad region",
  "Morze Bałtyckie": "Baltic Sea",
};

/** Names of whole theatres: the tracker uses them when it could not place a report, so they are no location. */
const UNPLACED = /^(Inne|Wojna w|Bliski Wschód|Afryka|Azja|Jemen i Morze|Syria$|Krym$)/;

export default defineSource({
  id: "liveuamap-strike-places",
  name: "Strike and combat reports by place (3 days)",
  repo: "simonkoszu/liveuamap-osint-monitor",
  category: "society",
  theme: "security",
  description:
    "A place named in strike, drone, missile or combat reports of the past 3 days, collected automatically from public news and official channels and not verified.",
  unit: "reports in 3 days",
  color: "#ff5a36",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ events: Record<string, any> }>(ctx.raw(this.repo, "main", "data/events.json"));
    if (!d.events || typeof d.events !== "object") throw new Error("events.json: no events");
    const since = Date.now() - DAYS * 86_400_000;
    type Place = { lon: number; lat: number; kinds: Map<string, number>; last: number; url?: string };
    const places = new Map<string, Place>();
    for (const e of Object.values(d.events)) {
      const at = Date.parse(e.timestamp);
      const kind = KINDS[e.tactical_category];
      const name: string = e.location_name ?? "";
      if (!(at >= since) || !kind || !name || UNPLACED.test(name)) continue;
      const p: Place = places.get(name) ?? { lon: e.lon, lat: e.lat, kinds: new Map<string, number>(), last: 0 };
      p.kinds.set(kind, (p.kinds.get(kind) ?? 0) + 1);
      if (at > p.last) {
        p.last = at;
        p.url = e.url;
      }
      places.set(name, p);
    }
    // The report texts are unchecked channel posts and can name people, so only the counts are kept (ADR 0008).
    return compact(
      [...places].map(([name, p]) => {
        const kinds = [...p.kinds].sort((a, b) => b[1] - a[1]);
        const total = kinds.reduce((a, [, n]) => a + n, 0);
        return point(p.lon, p.lat, {
          title: PLACES[name] ?? name,
          value: total,
          label: `${total} report${total === 1 ? "" : "s"} in ${DAYS} days`,
          time: new Date(p.last).toISOString(),
          url: p.url,
          key: name,
          extra: { status: "unverified", reports: kinds.map(([k, n]) => `${k} ${n}`).join(", ") },
        });
      }),
    );
  },
});
