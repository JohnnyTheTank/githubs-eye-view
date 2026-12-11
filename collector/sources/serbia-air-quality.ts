import { compact, defineSource, num, point } from "../lib/define.ts";
import { GRADSIGNAL_REPO, gradsignalFeed } from "./_gradsignal.ts";

export default defineSource({
  id: "serbia-air-quality",
  name: "Air quality in Serbia",
  repo: GRADSIGNAL_REPO,
  category: "nature",
  theme: "environment",
  description: "A station of the Serbian environment agency's network with its latest hourly fine-dust reading.",
  unit: "µg/m³ PM2.5",
  color: "#b6f09c",
  // Agency data under the Serbian Open Licence (stated in the file); the repository has no licence file.
  license: "unspecified",
  async collect(ctx) {
    const d = await gradsignalFeed(ctx, "air-srbija");
    return compact(
      d.stations.map((s: any) => {
        const fresh = (k: string) => {
          const v = s.values?.[k];
          return v && Date.now() - Date.parse(v.end) < 3 * 86_400_000 ? num(v.value) : undefined;
        };
        const pm25 = fresh("PM2.5");
        if (pm25 === undefined || pm25 < 0) return undefined;
        return point(s.lon, s.lat, {
          title: s.name,
          value: pm25,
          label: `PM2.5 ${pm25} µg/m³`,
          time: s.values["PM2.5"].end,
          url: "https://sepa.gov.rs/",
          extra: {
            pm10: fresh("PM10") ?? null,
            no2: fresh("NO2") ?? null,
            so2: fresh("SO2") ?? null,
            municipality: s.municipality ?? null,
          },
        });
      }),
    );
  },
});
