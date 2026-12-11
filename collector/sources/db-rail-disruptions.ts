import { compact, defineSource, pick, point } from "../lib/define.ts";
import type { Gazetteer, Place } from "../lib/gazetteer.ts";

/** Where messages that name no geocodable station are placed, by the publishing DB unit. */
const AUTHOR_HOME: Record<string, string> = {
  S_BAHN_MUC: "München",
  S_BAHN_HH: "Hamburg",
  S_BAHN_BERLIN: "Berlin",
};

/** "Freiburg(Breisgau) Hbf" → "Freiburg"; "Hamburg-Altona" → "Hamburg"; "Mayen Ost" → "Mayen". */
function stationToCity(raw: string): string[] {
  const s = raw
    .replace(/&[a-z]+;/g, " ")
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(Hbf|Hauptbahnhof|Bahnhof|Bf|Flughafen|Regionalbf|Fernbf)\b\.?/gi, " ")
    .replace(/[^\p{L}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return [];
  const out = [s];
  const first = s.split(/[\s-]/)[0];
  if (first && first !== s) out.push(first);
  return out;
}

function geocodeStation(gaz: Gazetteer, raw: string): Place | undefined {
  for (const cand of stationToCity(raw)) {
    if (cand.length < 3) continue;
    const c = gaz.city(cand, "DE");
    if (c) return c;
  }
  return undefined;
}

/** Splits "A ⇄ B", "A ↔ B", "A <> B", "A - B", "zwischen A und B" into station names. */
function routeEnds(text: string): string[] {
  const t = text.replace(/&lt;&gt;/g, "<>");
  const between = /zwischen\s+(.+?)\s+und\s+([^.:,;]+)/i.exec(t);
  if (between) return [between[1], between[2]];
  const parts = t.split(/\s*(?:⇄|↔|<>|\s-\s|–)\s*/);
  if (parts.length < 2) return [];
  // "Update RB73: Kempten - Pfronten: …" → the text after the last colon, and before the first one.
  return [parts[0].split(":").pop() ?? "", parts[1].split(":")[0]];
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "24.09.2026 13:02" or "24.09.2026" → Date (local German time is ignored; precision of a day is enough). */
function deDate(s: string | null | undefined): Date | undefined {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(s ?? "");
  if (!m) return undefined;
  return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)));
}

function locate(gaz: Gazetteer, d: any, text: string): Place | undefined {
  const sources = [
    d.headline ?? "",
    /(?:Streckenabschnitt|Betroffener Abschnitt)\s*:\s*([^❌🕜🚉ℹ]+)/u.exec(text)?.[1] ?? "",
  ];
  for (const src of sources) {
    const ends = routeEnds(src)
      .map((e) => geocodeStation(gaz, e))
      .filter((p): p is Place => !!p);
    if (ends.length === 2 && Math.abs(ends[0].lat - ends[1].lat) + Math.abs(ends[0].lon - ends[1].lon) < 4) {
      return {
        name: `${ends[0].name}–${ends[1].name}`,
        lon: (ends[0].lon + ends[1].lon) / 2,
        lat: (ends[0].lat + ends[1].lat) / 2,
      };
    }
    if (ends.length) return ends[0];
  }
  const home = AUTHOR_HOME[d.author] ?? (/S-Bahn Berlin/i.test(d.headline) ? "Berlin" : undefined);
  if (home) return gaz.city(home, "DE");
  // Last resort: a German town named in the headline, or a big city (≥ 100 000 people) named in the text.
  for (const [src, minPop] of [
    [d.headline ?? "", 0],
    [text, 100_000],
  ] as const) {
    for (const word of src.match(/\p{Lu}[\p{L}]{3,}/gu) ?? []) {
      const c = gaz.city(word, "DE");
      if (c && c.pop >= minPop) return c;
    }
  }
  return undefined;
}

export default defineSource({
  id: "db-rail-disruptions",
  name: "Deutsche Bahn disruptions",
  repo: "jfowl/bahn-de-disruptions-tracker",
  category: "transport",
  theme: "transit",
  description:
    "A current Deutsche Bahn disruption or construction notice, placed at the affected route or its main city.",
  color: "#ff3b4e",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "aktuelle-verkehrsmeldungen.json"));
    if (!Array.isArray(d.disruptions)) throw new Error("aktuelle-verkehrsmeldungen.json: no disruptions array");
    const now = Date.now();
    return compact(
      d.disruptions.map((x: any) => {
        const begin = deDate(x.durationBegin);
        const end = deDate(x.durationEnd);
        // Only notices that are in force now (or start within a day).
        if (!begin || begin.getTime() > now + 86_400_000) return undefined;
        if (end && end.getTime() + 86_400_000 < now) return undefined;
        const text = stripHtml(x.text ?? "");
        const place = locate(ctx.gaz, x, text);
        if (!place) return undefined;
        return point(place.lon, place.lat, {
          title: String(x.headline).replace(/\s+/g, " ").trim(),
          label: x.cause?.label,
          time: deDate(x.lastModified)?.toISOString(),
          url: x.mapHref ?? (x.detailPagePath ? `https://www.bahn.de${x.detailPagePath}` : undefined),
          extra: pick(
            {
              cause: x.cause?.label,
              lines: (x.lines ?? []).map((l: any) => l.name).join(", "),
              from: x.durationBegin,
              until: x.durationEnd,
              placed_at: place.name,
              summary: text.slice(0, 200),
            },
            ["cause", "lines", "from", "until", "placed_at", "summary"],
          ),
        });
      }),
    );
  },
});
