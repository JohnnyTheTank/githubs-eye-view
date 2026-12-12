import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "PantheonDeified/FloodWatch-South-India";

type Observation = {
  station_name: string;
  state: string;
  river: string;
  latitude: number | null;
  longitude: number | null;
  kind: string;
  value: number | null;
  warning_level: number | null;
  danger_level: number | null;
  observed_at: string;
  agency: string;
};

export default defineSource({
  id: "india-river-gauges",
  name: "River gauges in southern India",
  repo: REPO,
  category: "nature",
  theme: "weather",
  description:
    "A river telemetry station in southern or central India with the water level it last reported, in metres.",
  unit: "m",
  color: "#2dd4bf",
  license:
    "Data under its providers' terms, source: NWDP / National Water Informatics Centre and Central Water Commission, India; code MIT",
  async collect(ctx) {
    const data = await ctx.json<{ observations: Observation[] }>(ctx.raw(REPO, "main", "data/water-observations.json"));
    const cutoff = new Date(Date.now() - 10 * 86_400_000).toISOString();
    return compact(
      data.observations.map((o) => {
        const level = num(o.value);
        if (o.kind !== "river_level" || o.observed_at < cutoff || level === undefined) return undefined;
        if (level < 0.5 || level > 3000 || o.latitude === null || o.longitude === null) return undefined;
        const river = o.river && o.river !== "-" ? o.river : undefined;
        return point(num(o.longitude), num(o.latitude), {
          title: river ? `${o.station_name} (${river})` : o.station_name,
          value: level,
          label: `${level} m`,
          // Timestamps carry no zone; the agencies report Indian Standard Time.
          time: `${o.observed_at}+05:30`,
          extra: {
            state: o.state,
            agency: o.agency,
            warning_level_m: o.warning_level,
            danger_level_m: o.danger_level,
          },
        });
      }),
    );
  },
});
