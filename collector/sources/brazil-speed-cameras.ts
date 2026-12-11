import { compact, defineSource, num, point } from "../lib/define.ts";

/** Federal highways only (transport department and concession regulator): all sources together are over 10,000. */
const FEDERAL = new Set(["dnit", "antt"]);
const KIND: Record<string, string> = {
  fixedSpeed: "Speed camera",
  electronicBump: "Electronic speed bump",
  redLight: "Red-light camera",
};

export default defineSource({
  id: "brazil-speed-cameras",
  name: "Speed cameras on Brazil's federal highways",
  repo: "gabe-rbo/pathfinder-data",
  category: "transport",
  theme: "transit",
  description: "An active speed camera or electronic speed bump on a Brazilian federal highway.",
  unit: "km/h limit",
  color: "#f9c74f",
  license: "unspecified",
  async collect(ctx) {
    const manifest = await ctx.json(ctx.raw(this.repo, "data", "manifest.json"));
    const states = Object.values<{ file: string }>(manifest.states);
    const files = await Promise.all(states.map((s) => ctx.json(ctx.raw(this.repo, "data", s.file))));
    return compact(
      files.flatMap((f) =>
        (f.cameras as any[])
          .filter((c) => FEDERAL.has(c.source) && c.status === "active")
          .map((c) => {
            const limit = num(c.speedLimit);
            const kind = KIND[c.kind] ?? "Speed control";
            return point(c.coordinate?.[1], c.coordinate?.[0], {
              title: `${kind} on ${c.road}${c.kilometer != null ? `, km ${c.kilometer}` : ""}`,
              value: limit,
              label: limit ? `${limit} km/h` : kind,
              time: c.lastSeen,
              extra: { state: c.state, road: c.road ?? null, direction: c.directionLabel ?? null },
            });
          }),
      ),
    );
  },
});
