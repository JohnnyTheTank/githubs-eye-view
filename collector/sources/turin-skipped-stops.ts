import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "turin-skipped-stops",
  name: "Skipped bus and tram stops (Turin)",
  repo: "TCdesign-dev/deviato",
  category: "transport",
  theme: "transit",
  description: "A bus or tram stop around Turin that is currently suspended or bypassed by a detour.",
  unit: "lines affected",
  color: "#ff6fae",
  license:
    "GTT open data (attribution required, non-commercial use only under GTT's licence), source: GTT S.p.A. – Gruppo Torinese Trasporti; © OpenStreetMap contributors (ODbL); code Apache-2.0",
  async collect(ctx) {
    const base = (path: string) => ctx.raw(this.repo, "gh-pages", `v1/${path}`);
    const index = await ctx.json(base("indice.json"));
    if (!Array.isArray(index?.linee)) throw new Error("indice.json: no linee");
    const now = Date.now();
    const stops = new Map<string, { stop: any; lines: Set<string>; notice: any }>();
    // One small state file per line; fetch them a few at a time.
    for (let i = 0; i < index.linee.length; i += 16) {
      await Promise.all(
        index.linee.slice(i, i + 16).map(async (line: any) => {
          const d = await ctx.json(base(`stato/${line.id}.json`)).catch(() => undefined);
          for (const a of d?.avvisi ?? []) {
            const notice = a.avviso ?? {};
            if (Date.parse(notice.dal) > now || Date.parse(notice.al) < now) continue;
            for (const s of a.impatto?.fermate ?? []) {
              if (s.stato !== "skipped" && s.stato !== "declaredSuspended") continue;
              const stop = d.fermate?.[s.id];
              if (!stop?.p) continue;
              const hit = stops.get(s.id) ?? { stop, lines: new Set<string>(), notice };
              hit.lines.add(String(line.nome));
              stops.set(s.id, hit);
            }
          }
        }),
      );
    }
    return compact(
      [...stops.values()].map(({ stop, lines, notice }) =>
        point(stop.p[1], stop.p[0], {
          title: String(stop.n).replace(/^Fermata \d+ - /, ""),
          value: lines.size,
          label: `Line ${[...lines].join(", ")}`,
          time: notice.dal,
          url: notice.url,
          extra: { stop_code: stop.c ?? null, notice: notice.titolo ?? null, until: notice.al ?? null },
        }),
      ),
    );
  },
});
