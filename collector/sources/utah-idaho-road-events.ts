import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "utah-idaho-road-events",
  name: "Road events in Utah and Idaho",
  repo: "familygamejars-spec/upcanyon",
  category: "transport",
  theme: "transit",
  description: "An incident, closure or roadwork that the Utah or Idaho transport department lists as active.",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const files = await Promise.all(
      ["udot", "idaho"].map((s) => ctx.json(ctx.raw(this.repo, "main", `data/${s}/events.json`))),
    );
    return compact(
      files.flatMap((d, i) => {
        if (!Array.isArray(d.data)) throw new Error("events.json: no data array");
        return (d.data as any[]).map((e) =>
          point(e.lon, e.lat, {
            title: [e.type === "incident" ? "Incident" : "Roadwork or closure", e.roadway].filter(Boolean).join(": "),
            time: e.reported || e.start || undefined,
            key: `${i}:${e.id}`,
            extra: {
              ...pick(e, ["description", "lanesAffected"]),
              road_closed: e.fullClosure ? "yes" : null,
            },
          }),
        );
      }),
    );
  },
});
