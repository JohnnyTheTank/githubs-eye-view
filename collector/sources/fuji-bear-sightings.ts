import { compact, defineSource, num, pick, point } from "../lib/define.ts";

/** bear_type values in the source (Japanese). */
const BEAR_TYPE: Record<string, string> = {
  オトナ: "adult",
  コドモ: "cub",
  "オトナ・コドモ": "adult with cub",
  不明: "unknown",
};

/** Municipalities around Lake Yamanaka and Mt Fuji (romanised). */
const TOWN: Record<string, string> = {
  富士河口湖町: "Fujikawaguchiko",
  山中湖村: "Yamanakako",
  富士吉田市: "Fujiyoshida",
  鳴沢村: "Narusawa",
  忍野村: "Oshino",
  道志村: "Doshi",
  西桂町: "Nishikatsura",
};

export default defineSource({
  id: "fuji-bear-sightings",
  name: "Bear sightings near Mt Fuji",
  repo: "spyral81/yamanakako-bear-data",
  category: "nature",
  theme: "wildlife",
  description:
    "An Asian black bear sighting reported by Yamanashi Prefecture or Yamanakako village around Mt Fuji in the last 60 days.",
  unit: "bears seen",
  color: "#c47a3d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "sightings.json"));
    if (!Array.isArray(d.sightings)) throw new Error("sightings.json: no sightings array");
    // Sightings are sparse (and stop in winter), so the window is wider than for most layers.
    const cutoff = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      d.sightings
        .filter((s: any) => String(s.date) >= cutoff)
        .map((s: any) => {
          const count = num(s.count) ?? 1;
          const town = TOWN[s.municipality] ?? s.municipality;
          return point(s.lng, s.lat, {
            title: `Bear sighting, ${town}`,
            value: count,
            label: `${count} ${BEAR_TYPE[s.bear_type] ?? "bear"}${count > 1 ? "s" : ""}`,
            time: s.date,
            url: s.source_url,
            extra: pick(
              {
                place: s.location,
                type: BEAR_TYPE[s.bear_type] ?? s.bear_type,
                details: s.detail,
                reported_by:
                  s.source === "山梨県"
                    ? "Yamanashi Prefecture"
                    : s.source === "山中湖村"
                      ? "Yamanakako village"
                      : s.source,
              },
              ["place", "type", "details", "reported_by"],
            ),
          });
        }),
    );
  },
});
