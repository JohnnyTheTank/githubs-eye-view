import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "tsa-wait-times",
  name: "US airport security wait times",
  repo: "BorisHaz/tsa-wait-times",
  category: "transport",
  theme: "flights",
  description: "Current TSA security checkpoint wait at a major US airport; bigger dots mean longer queues.",
  unit: "minutes",
  color: "#ffb02e",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data.json"));
    if (!Array.isArray(d.airports) || typeof d.wait_times !== "object") throw new Error("data.json: unexpected shape");
    return compact(
      d.airports.map((a: any) => {
        const ap = ctx.gaz.airport(a.code);
        const wait = num(d.wait_times[a.code]);
        if (!ap || wait === undefined) return undefined;
        return point(ap.lon, ap.lat, {
          title: `${a.name} (${a.code})`,
          value: wait,
          label: `${wait} min`,
          time: d.updated_at,
          extra: {
            region: a.region ?? null,
            drive_to_airport_min: num(d.drive_times?.[a.code]) ?? null,
            faa_alert: faaAlert(d.faa_alerts?.[a.code]),
          },
        });
      }),
    );
  },
});

/** FAA alerts are keyed by airport; the shape varies, so accept a string or an object with a text field. */
function faaAlert(a: unknown): string | null {
  if (!a) return null;
  if (typeof a === "string") return a.slice(0, 200);
  if (typeof a === "object") {
    const o = a as Record<string, unknown>;
    const text = o.reason ?? o.description ?? o.type ?? o.status ?? JSON.stringify(o);
    return String(text).slice(0, 200);
  }
  return String(a);
}
