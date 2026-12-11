import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const KINDS: Record<string, string> = {
  gp: "family doctors",
  ped: "paediatricians",
  gyn: "gynaecologists",
  den: "dentists",
  "den-y": "youth dentists",
  "den-s": "student dentists",
};

/** Public institutions are named; private practices often carry their owner's name, so those are not. */
const PUBLIC = /ZDRAVSTVENI DOM|BOLNIŠNICA|KLINIČNI CENTER|ZOBNA POLIKLINIKA/;

export default defineSource({
  id: "slovenia-doctors-accepting",
  name: "Doctors taking new patients (Slovenia)",
  repo: "sledilnik/zdravniki-data",
  category: "society",
  theme: "health",
  description:
    "A place where doctors or dentists of Slovenia's public health insurance practise; the size counts those taking new patients.",
  unit: "doctors taking patients",
  color: "#2ee59d",
  license: "unspecified",
  async collect(ctx) {
    const file = (name: string) => ctx.text(ctx.raw(this.repo, "master", `csv/${name}`));
    const [doctors, institutions, stamp] = await Promise.all([
      file("doctors.csv"),
      file("institutions.csv"),
      file("doctors.csv.timestamp"),
    ]);
    const inst = new Map(parseCsv(institutions, ",").map((r) => [r.id_inst, r]));
    const rows = parseCsv(doctors, ",");
    if (!rows[0] || !("accepts" in rows[0]) || !inst.size) throw new Error("zdravniki: unexpected columns");
    const time = new Date(Number(stamp.trim()) * 1000).toISOString();

    const places = new Map<
      string,
      { lon: number; lat: number; inst: Record<string, string>; city: string; all: number; open: Map<string, number> }
    >();
    for (const r of rows) {
      const i = inst.get(r.id_inst);
      if (!i || !KINDS[r.type]) continue;
      // A doctor may work at another address than the institution's seat.
      const lat = num(r.lat) ?? num(i.lat);
      const lon = num(r.lon) ?? num(i.lon);
      if (lat === undefined || lon === undefined) continue;
      const key = `${r.id_inst}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
      let p = places.get(key);
      if (!p) {
        p = { lon, lat, inst: i, city: r.city || i.city, all: 0, open: new Map() };
        places.set(key, p);
      }
      p.all++;
      if ((r.accepts_override || r.accepts) === "y") p.open.set(r.type, (p.open.get(r.type) ?? 0) + 1);
    }

    return compact(
      [...places.values()].map((p) => {
        const open = [...p.open.values()].reduce((a, b) => a + b, 0);
        return point(p.lon, p.lat, {
          title: PUBLIC.test(p.inst.name) ? p.inst.name : `Medical practice, ${p.city}`,
          value: open,
          label: open ? `${open} of ${p.all} taking new patients` : "not taking new patients",
          time,
          url: "https://zdravniki.sledilnik.org/",
          extra: {
            town: p.city,
            doctors: p.all,
            ...Object.fromEntries([...p.open].map(([k, n]) => [`open_${KINDS[k].replaceAll(" ", "_")}`, n])),
          },
        });
      }),
    );
  },
});
