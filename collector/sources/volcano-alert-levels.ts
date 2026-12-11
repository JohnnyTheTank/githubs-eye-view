import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

type Volcano = { vnum: number; name: string; country: string; lat: number; lon: number };
type Level = {
  vnum: number;
  agency: string;
  level: number;
  orig: string;
  elevated: boolean;
  time: string | null;
  url: string;
};
type Alert = {
  vnum: number;
  name: string;
  color_code: string;
  alert_level: string;
  observatory: string;
  sent_utc: string;
  url: string;
};

/** JMA's level names, which the bundle carries only in Japanese. */
const JMA_LEVELS: Record<number, string> = {
  2: "Do not approach the crater",
  3: "Do not approach the volcano",
  4: "Prepare to evacuate",
  5: "Evacuate",
};

/** PHIVOLCS levels are left out: `philippines-volcano-alerts` already shows them. */
const SKIP_AGENCIES = new Set(["PHIVOLCS"]);

export default defineSource({
  id: "volcano-alert-levels",
  name: "Raised volcano alert levels",
  repo: "MiHShih/volcano-pulse-data",
  category: "nature",
  theme: "hazards",
  description:
    "A volcano whose observatory (JMA, GeoNet or USGS) currently has it above the lowest alert level. Volcano positions from the Smithsonian Global Volcanism Program.",
  unit: "alert level",
  color: "#ff4500",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ volcanoes: Volcano[]; levels: Level[]; alerts: Alert[] }>(
      ctx.raw(this.repo, "main", "bundle.json"),
    );
    if (!Array.isArray(d.volcanoes) || !Array.isArray(d.levels)) throw new Error("bundle.json: unexpected shape");
    const byVnum = new Map(d.volcanoes.map((v) => [v.vnum, v]));
    const out: (GeoFeature | undefined)[] = [];
    for (const l of d.levels) {
      if (!l.elevated || SKIP_AGENCIES.has(l.agency)) continue;
      const v = byVnum.get(l.vnum);
      if (!v) continue;
      out.push(
        point(v.lon, v.lat, {
          title: `${v.name} (${v.country})`,
          value: l.level,
          label: `Level ${l.level} (${l.agency})`,
          time: l.time ?? undefined,
          url: l.url,
          key: `level:${l.vnum}`,
          extra: { agency: l.agency, notice: (l.agency === "JMA" && JMA_LEVELS[l.level]) || l.orig },
        }),
      );
    }
    // US volcano notices (USGS HANS) carry a colour code instead of a number.
    const colour: Record<string, number> = { GREEN: 0, YELLOW: 1, ORANGE: 2, RED: 3 };
    for (const a of d.alerts ?? []) {
      const v = byVnum.get(a.vnum);
      const lvl = colour[a.color_code?.toUpperCase()];
      if (!v || !lvl) continue;
      out.push(
        point(v.lon, v.lat, {
          title: `${v.name} (${v.country})`,
          value: lvl,
          label: `${a.color_code}/${a.alert_level}`,
          time: a.sent_utc,
          url: a.url,
          key: `hans:${a.vnum}`,
          extra: { agency: a.observatory },
        }),
      );
    }
    return compact(out);
  },
});
