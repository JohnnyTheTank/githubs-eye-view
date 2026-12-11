import { compact, defineSource, num, point } from "../lib/define.ts";

/** Nights taken, newest first. A night holds a few hundred meteors. */
const NIGHTS = 3;
const MAX = 3000;

export default defineSource({
  id: "uk-meteors",
  name: "Meteors seen over the UK",
  repo: "jamespsmith2018-ops/uk-meteor-data",
  category: "nature",
  theme: "space",
  description:
    "A shooting star recorded by several meteor cameras in the last few nights, placed under the middle of its path through the sky.",
  unit: "km/s entry speed",
  color: "#fff27a",
  license: "unspecified",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const dir = `data/summary/${year}`;
    const files = (await ctx.listDir(this.repo, "main", dir)).filter((f) => /^\d{8}\.json$/.test(f.name));
    if (!files.length) throw new Error("no nightly summaries");
    const rows: any[] = [];
    for (const f of files.slice(-NIGHTS)) rows.push(...(await ctx.json<any[]>(ctx.raw(this.repo, "main", f.path))));
    // Camera and station codes are left out: they point at the homes of amateur observers.
    return compact(
      rows.slice(-MAX).map((r) => {
        const lat = (Number(r._lat1) + Number(r._lat2)) / 2;
        const lon = (Number(r._lng1) + Number(r._lng2)) / 2;
        const speed = num(r._vg);
        const t = String(r._localtime ?? "").match(/_(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)/);
        const time = t ? `${t[1]}-${t[2]}-${t[3]}T${t[4]}:${t[5]}:${t[6]}Z` : undefined;
        const shower = r._stream && !/^(spo|\.\.\.)$/i.test(r._stream) ? String(r._stream) : null;
        return point(lon, lat, {
          title: shower ? `Meteor (shower ${shower})` : "Sporadic meteor",
          value: speed !== undefined ? Math.round(speed * 10) / 10 : undefined,
          label: speed !== undefined ? `${Math.round(speed)} km/s` : undefined,
          time,
          extra: {
            magnitude: num(r._mag) ?? null,
            start_height_km: num(r._H1) !== undefined ? Math.round(Number(r._H1)) : null,
            end_height_km: num(r._H2) !== undefined ? Math.round(Number(r._H2)) : null,
          },
        });
      }),
    );
  },
});
