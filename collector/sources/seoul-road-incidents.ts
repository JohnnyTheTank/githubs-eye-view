import { compact, defineSource, point } from "../lib/define.ts";

const KINDS: Record<string, string> = {
  A01: "Traffic accident",
  A02: "Vehicle breakdown",
  A03: "Pedestrian accident",
  A04: "Road works",
  A05: "Debris on the road",
  A06: "Bus accident",
  A07: "Subway accident",
  A08: "Fire",
  A09: "Weather or disaster",
  A10: "Rally or event",
  A11: "Congestion",
  A12: "Incident report",
  A13: "Traffic notice",
};

/** "202612110921" in Korean time → ISO. */
function kst(s: string): string | undefined {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(s ?? "");
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+09:00`).toISOString() : undefined;
}

/** Row: id, kind code, kind, sub code, road link, lat, lon, start, expected end, text. */
type Row = [string, string, string, string, string, number, number, string, string, string];

export default defineSource({
  id: "seoul-road-incidents",
  name: "Road incidents in Seoul",
  repo: "340patrolman/datamap",
  category: "transport",
  theme: "transit",
  description: "A current accident, breakdown, closure or road work on a main road in Seoul.",
  color: "#ff8c42",
  license: "unspecified",
  async collect(ctx) {
    // From the Seoul Open Data Plaza (TOPIS, dataset OA-13315, "no restriction on use").
    const d = await ctx.json<{ made: string; items: Row[] }>(ctx.raw(this.repo, "main", "data/live-acc-seoul.json"));
    if (!Array.isArray(d.items)) throw new Error("live-acc-seoul.json: no items");
    const made = Date.parse(`${d.made.replace(" ", "T")}:00+09:00`);
    if (!(Date.now() - made < 3 * 86_400_000)) throw new Error(`live-acc-seoul.json is stale (${d.made})`);
    return compact(
      d.items.map(([, code, kind, , , lat, lon, start, end, text]) => {
        const until = kst(end);
        // Drop what had already ended when the file was written.
        if (until && Date.parse(until) < made) return undefined;
        const title = KINDS[code] ?? kind;
        return point(lon, lat, {
          title,
          label: title,
          time: kst(start),
          extra: {
            notice_ko: text.replace(/\s+/g, " ").trim().slice(0, 200),
            expected_end: until ? until.slice(0, 10) : null,
          },
        });
      }),
    );
  },
});
