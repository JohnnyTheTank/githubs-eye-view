import { compact, defineSource, point } from "../lib/define.ts";

/** Areas whose national warnings other layers already show. */
const ELSEWHERE = new Set(["Coastal Japan", "Coastal Denmark", "Coastal Russia", "Coastal Norway"]);

/** Broadcast warnings about these are part of the naval warnings layer. */
const MILITARY = /GUNNERY|FIRING|MISSILE|ROCKET|SPACE DEBRIS|\bMINES?\b|PIRA(CY|TE)|MILITARY|EXERCISES?|GNSS|\bGPS\b/i;

/** Search-and-rescue messages concern people and private boats. */
const PEOPLE =
  /OVERBOARD|PERSONS?\s+(IN\s+(THE\s+)?WATER|MISSING)|MISSING\s+(PERSON|VESSEL|YACHT|BOAT|FISH|DIVER|SWIMMER)|SEARCH AND RESCUE|\bSAR\b|DISTRESS|MAYDAY|FELL\s+(IN|INTO|OVERBOARD)|DISAPPEARED|PERSONS?\s+ON\s?BOARD|MISSING\s+(CREW|MAN\b)|YACHT|SAILING (VESSEL|BOAT)|\bP\.?O\.?B\b/i;

/** First match wins. */
const KINDS: [RegExp, string][] = [
  [/GUNNERY|FIRING|MISSILE|ROCKET|SPACE DEBRIS|MILITARY|EXERCISE/i, "Firing or exercise"],
  [/DRIFT|ADRIFT|DERELICT/i, "Drifting object"],
  [/WRECK|SUNK|OBSTRUCTION|SHOAL/i, "Wreck or obstruction"],
  [/CABLE|PIPELINE/i, "Cable or pipeline work"],
  [/BUOY|BEACON|LIGHTHOUSE|\bLIGHT\b|RACON|\bAIS\b|DGPS/i, "Buoy or light changed"],
  [/DREDG/i, "Dredging"],
  [/RIG\b|PLATFORM|DRILLING|MODU/i, "Offshore rig"],
  [/SURVEY|SEISMIC/i, "Survey work"],
  [/UNDERWATER|DIVING|OPERATIONS/i, "Work at sea"],
  [/TOW(ING|ED)?\b/i, "Towing"],
];

/** "44-40.72N 001-09.71W", "39-59-12N 004-16-01E" */
const POS =
  /(\d{1,2})[-°](\d{1,2}(?:\.\d+)?)(?:[-'′](\d{1,2}(?:\.\d+)?))?['′"″]*\s*([NS])[\s,，、./]*(\d{1,3})[-°](\d{1,2}(?:\.\d+)?)(?:[-'′](\d{1,2}(?:\.\d+)?))?['′"″]*\s*([EW])/;

function firstPosition(text: string): [number, number] | undefined {
  const m = POS.exec(text);
  if (!m || Number(m[2]) >= 60 || Number(m[6]) >= 60) return undefined;
  const deg = (d: string, min: string, sec: string | undefined, hemi: string) =>
    (hemi === "S" || hemi === "W" ? -1 : 1) * (Number(d) + Number(min) / 60 + Number(sec ?? 0) / 3600);
  return [deg(m[5], m[6], m[7], m[8]), deg(m[1], m[2], m[3], m[4])];
}

interface Warning {
  id: string;
  d: string;
  /** Original text. */
  t: string;
  /** English translation, when the original is in another script. */
  e?: string;
}

export default defineSource({
  id: "coastal-navigation-warnings",
  name: "Coastal and NAVAREA warnings to ships",
  repo: "superman2480/marinersguide-navwarn",
  category: "transport",
  theme: "ships",
  description:
    "The first position named in a navigational warning of the last 30 days that is still in force, worldwide.",
  color: "#74c7ff",
  license:
    "unspecified; collected by SeaLagom (www.sealagom.com): credit and link required, companies need a licence to pass it on",
  async collect(ctx) {
    const base = (file: string) => ctx.raw(this.repo, "main", `navwarn/${file}`);
    const index = await ctx.json<{ fetched: string; areas: { a: string; f?: string }[] }>(base("index.json"));
    if (!Array.isArray(index?.areas)) throw new Error("index.json: no areas array");
    if (!(Date.now() - Date.parse(index.fetched) < 3 * 86_400_000)) throw new Error("index.json is out of date");
    const areas = index.areas.filter((a) => a.f && /^[a-z0-9-]+\.json$/.test(a.f) && !ELSEWHERE.has(a.a));
    const files = await Promise.all(areas.map((a) => ctx.json<{ a: string; w: Warning[] }>(base(a.f as string))));

    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const rows = files
      .flatMap(({ a, w }) => w.map((warning) => ({ area: a, ...warning })))
      .filter((w) => w.d >= since)
      .sort((x, y) => y.d.localeCompare(x.d));

    return compact(
      rows.map((w) => {
        const text = (w.e ?? w.t).replace(/\s+/g, " ").trim();
        // Bulletins that list other warnings, rig lists and ice reports have no single position.
        if (/WARNINGS? IN FORCE|RIGLIST|ICEBERG|ICE BULLETIN/i.test(text) || PEOPLE.test(text)) return undefined;
        if (!w.area.startsWith("Coastal") && MILITARY.test(text)) return undefined;
        const at = firstPosition(w.t) ?? firstPosition(text);
        if (!at) return undefined;
        const kind = KINDS.find(([re]) => re.test(text))?.[1] ?? "Navigational warning";
        const plain = text.replace(/\S+@\S+/g, "").replace(/\+?\d[\d ()-]{8,}\d(?![\d.-]*\s*[NSEW])/g, "");
        return point(at[0], at[1], {
          title: `${kind}: ${w.area.replace(/^Coastal /, "")}`,
          label: kind,
          time: w.d,
          url: "https://www.sealagom.com/",
          extra: {
            warning: w.id,
            text: plain.length > 180 ? `${plain.slice(0, 177)}…` : plain,
            source: "SeaLagom",
          },
        });
      }),
    );
  },
});
