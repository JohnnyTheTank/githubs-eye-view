import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-nuclear-reactor-output",
  name: "US nuclear reactors today",
  repo: "metacog-osint/elements",
  category: "infrastructure",
  theme: "energy",
  description:
    "A US nuclear power plant and the share of full power its reactors reported to the regulator this morning.",
  unit: "% of full power",
  color: "#d4ff3a",
  license:
    "US Government work (public domain, credit appreciated), source: US Nuclear Regulatory Commission; positions FEMA; code AGPL-3.0",
  async collect(ctx) {
    const [status, places] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/nrc_status.json")),
      ctx.json(ctx.raw(this.repo, "main", "catalog/us_reactors.json")),
    ]);
    const days: { date: string; units: Record<string, number> }[] = status?.records;
    if (!Array.isArray(days) || !places?.units) throw new Error("nrc_status.json: unexpected format");
    const [latest, before] = [...days].sort((a, b) => b.date.localeCompare(a.date));
    if (!latest || Date.now() - Date.parse(latest.date) > 14 * 86_400_000) throw new Error("reactor status is stale");

    // Reactor units of one plant stand side by side, so they share a dot.
    type Unit = { name: string; now: number; was?: number };
    const plants = new Map<string, { lat: number; lon: number; units: Unit[] }>();
    for (const [name, value] of Object.entries(latest.units)) {
      const at = places.units[name];
      const now = num(value);
      if (!at || now === undefined) continue;
      const [lat, lon, , , , plant] = at;
      const p = plants.get(plant) ?? { lat, lon, units: [] as Unit[] };
      p.units.push({ name, now, was: num(before?.units[name]) });
      plants.set(plant, p);
    }

    return compact(
      [...plants].map(([plant, p]) => {
        const share = Math.round(p.units.reduce((s, u) => s + u.now, 0) / p.units.length);
        const off = p.units.filter((u) => u.now === 0).length;
        return point(p.lon, p.lat, {
          title: plant,
          value: share,
          label: `${share}% of full power${off ? `, ${off} of ${p.units.length} reactors off` : ""}`,
          time: latest.date,
          url: "https://www.nrc.gov/reading-rm/doc-collections/event-status/reactor-status/",
          extra: {
            ...Object.fromEntries(
              p.units.map((u) => [
                u.name,
                u.was === undefined || u.was === u.now ? `${u.now}%` : `${u.now}% (day before ${u.was}%)`,
              ]),
            ),
            source: "US Nuclear Regulatory Commission",
          },
        });
      }),
    );
  },
});
