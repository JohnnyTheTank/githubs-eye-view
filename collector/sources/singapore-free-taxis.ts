import { compact, defineSource, point } from "../lib/define.ts";
import { latestState } from "./_daily-ndjson.ts";

export default defineSource({
  id: "singapore-free-taxis",
  name: "Free taxis in Singapore",
  repo: "vincentwesley/sg-time-machine",
  category: "transport",
  theme: "transit",
  description: "Taxis waiting for a ride in Singapore in the latest snapshot, counted per cell of about 1 km.",
  unit: "free taxis",
  color: "#ffe14d",
  license:
    "Singapore Open Data Licence v1.0, contains information from Taxi Availability, Land Transport Authority; code MIT",
  async collect(ctx) {
    const { time, state } = await latestState<number>(ctx, this.repo, "taxi");
    return compact(
      [...state].map(([cell, n]) => {
        // "<floor(lat*100)>_<floor(lon*100)>"
        const [la, lo] = cell.split("_").map(Number);
        if (!(n > 0)) return undefined;
        return point((lo + 0.5) / 100, (la + 0.5) / 100, {
          title: `${n} free taxi${n === 1 ? "" : "s"} in this block`,
          value: n,
          label: `${n} taxi${n === 1 ? "" : "s"}`,
          time,
        });
      }),
    );
  },
});
