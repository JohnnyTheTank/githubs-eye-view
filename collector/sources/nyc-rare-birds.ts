import { compact, defineSource, point } from "../lib/define.ts";

const MONTHS: Record<string, string> = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};

/** "Dec 03, 2026 14:39" (New York local time) → ISO string. DST is approximated as April–October. */
function nyTime(s: string): string | undefined {
  const m = /^(\w{3}) (\d{2}), (\d{4})(?: (\d{2}):(\d{2}))?/.exec(s);
  if (!m || !MONTHS[m[1]]) return undefined;
  const mm = MONTHS[m[1]];
  const off = mm >= "04" && mm <= "10" ? "-04:00" : "-05:00";
  return new Date(`${m[3]}-${mm}-${m[2]}T${m[4] ?? "12"}:${m[5] ?? "00"}:00${off}`).toISOString();
}

export default defineSource({
  id: "nyc-rare-birds",
  name: "Rare birds (New York State)",
  repo: "AreebaFatimaa/nyc-rare-birds",
  category: "nature",
  theme: "wildlife",
  description: "A rare or unusual bird species reported to eBird in New York State during the past week.",
  unit: "reports",
  color: "#ffd23f",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/birds.json"));
    if (!Array.isArray(d?.sightings)) throw new Error("birds.json has no sightings array");
    // Several birders often report the same bird at the same place: merge those, newest first.
    // Observer names are never used.
    const groups = new Map<string, { s: any; n: number; time?: string }>();
    for (const s of d.sightings) {
      const key = `${s.species}|${s.location?.name}`;
      const time = nyTime(String(s.date ?? ""));
      const g = groups.get(key);
      if (!g) groups.set(key, { s, n: 1, time });
      else {
        g.n++;
        if ((time ?? "") > (g.time ?? "")) g.time = time;
      }
    }
    return compact(
      [...groups.values()]
        .sort((a, b) => (b.time ?? "").localeCompare(a.time ?? ""))
        .map(({ s, n, time }) => {
          // eBird appends " US-NY 40.77249, -73.96775" to pinned locations; drop it before splitting.
          const parts = String(s.location?.name ?? "")
            .replace(/\s+US-[A-Z]{2}\s+-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?/, "")
            .split(",")
            .map((p) => p.trim());
          // "Hotspot, County, State, Country". A first part with house numbers or coordinates is a private
          // eBird location (often a home): hide its name and blur the position to about 1 km.
          const county = parts.length >= 3 ? parts[parts.length - 3] : undefined;
          const personal = /\d/.test(parts[0] ?? "") || /\d/.test(parts[1] ?? "");
          const r = (x: number) => (personal ? Math.round(x * 100) / 100 : x);
          return point(r(s.location?.lng), r(s.location?.lat), {
            title: s.species,
            value: n,
            label: n > 1 ? `${n} reports` : "1 report",
            time,
            url: s.wikipedia?.source || undefined,
            extra: {
              scientific_name: s.scientific_name ?? null,
              place: personal ? null : parts.slice(0, Math.max(1, parts.length - 3)).join(", "),
              county: county ?? null,
            },
          });
        }),
    );
  },
});
