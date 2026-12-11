import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "tainan-traffic-accidents",
  name: "Traffic accidents in Tainan",
  repo: "kiang/tntcc.tainan.gov.tw",
  category: "transport",
  theme: "transit",
  description: "A traffic accident in Tainan, Taiwan, during the past day, as the city's traffic centre lists it.",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    // One file per event, named by its Taiwan wall-clock time, in a folder per month.
    const taiwan = (ms: number) => new Date(ms + 8 * 3_600_000).toISOString().replace(/\D/g, "").slice(0, 14);
    const cutoff = taiwan(Date.now() - 86_400_000);
    const months = [...new Set([cutoff, taiwan(Date.now())].map((s) => `${s.slice(0, 4)}/${s.slice(4, 6)}`))];
    const listed = await Promise.all(months.map((m) => ctx.listDir(this.repo, "master", m).catch(() => [])));
    const files = listed.flat().filter((f) => /^\d/.test(f.name) && f.name >= cutoff);
    const events = await Promise.all(files.map((f) => ctx.json(ctx.raw(this.repo, "master", f.path))));
    // Three decimals (about 100 m), so that a point does not single out a house.
    const round = (v: unknown) => Math.round(Number(v) * 1000) / 1000;
    return compact(
      events.map((e) => {
        // Fire calls and medical emergencies at homes are left out: only accidents on the road.
        if (e.eventType !== "ACCIDENT" || e.eventContent !== "車禍") return undefined;
        return point(round(e.eventWgsx), round(e.eventWgsy), {
          title: "Traffic accident",
          time: e.eventHappenTime,
          key: e.eventId,
          extra: { district: e.eventTownName ?? null },
        });
      }),
    );
  },
});
