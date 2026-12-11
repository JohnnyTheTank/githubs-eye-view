import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "alberta-er-wait-times",
  name: "Alberta emergency wait times",
  repo: "ievsantillan/hss_ed-wait-times",
  category: "society",
  theme: "health",
  description: "Estimated wait to see a doctor at emergency departments and urgent care centres in Alberta.",
  unit: "minutes",
  color: "#80ed99",
  license: "unspecified",
  async collect(ctx) {
    const [sites, history] = await Promise.all(
      ["scripts/ahs-snapshot.json", "public/wait-history.json"].map((f) => ctx.json(ctx.raw(this.repo, "main", f))),
    );
    // History keys are "<site id>:<name>:<category>"; the snapshot holds each site's map link with coordinates.
    const latest = new Map<string, { t: string; m: number | null }>();
    let newest = 0;
    for (const [key, series] of Object.entries<any[]>(history ?? {})) {
      const [id, name] = key.split(":");
      const last = series[series.length - 1];
      if (!last) continue;
      const t = Date.parse(last.t);
      newest = Math.max(newest, t);
      const k = `${id}:${name}`;
      const old = latest.get(k);
      if (!old || Date.parse(old.t) < t) latest.set(k, last);
    }
    if (!newest) throw new Error("wait-history.json: empty");
    const out = [];
    for (const [region, categories] of Object.entries<any>(sites ?? {})) {
      for (const list of Object.values<any>(categories)) {
        for (const s of list) {
          const w = latest.get(`${s.SiteId}:${s.Name}`);
          if (!w || typeof w.m !== "number" || Date.parse(w.t) < newest - 24 * 3_600_000) continue;
          const at = /query=(-?[\d.]+),\s*(-?[\d.]+)/.exec(s.GoogleMapsLinkDirection ?? "");
          if (!at) continue;
          const h = Math.floor(w.m / 60);
          out.push(
            point(at[2], at[1], {
              title: s.Name,
              value: w.m,
              label: h ? `${h} h ${w.m % 60} min` : `${w.m} min`,
              time: w.t,
              url: s.URL,
              extra: { area: region, type: s.Category },
            }),
          );
        }
      }
    }
    return compact(out);
  },
});
