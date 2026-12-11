import { unzipSync } from "fflate";
import { compact, defineSource, num, point } from "../lib/define.ts";

// ---------------------------------------------------------------------------------------------
// Minimal reader for legacy Excel (.xls, BIFF8 inside a Compound File). It only understands what
// the Spanish ministry's export uses: shared strings, inline strings and numbers of one sheet.
// ---------------------------------------------------------------------------------------------

/** Pulls the "Workbook" stream out of a Compound File Binary container. */
function cfbWorkbook(buf: Uint8Array): Uint8Array {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0xe011cfd0) throw new Error("not a Compound File (.xls)");
  const ss = 1 << dv.getUint16(30, true);
  const sector = (id: number) => 512 + id * ss;
  const END = 0xfffffffe;
  // FAT sector ids: 109 in the header, the rest in a DIFAT chain.
  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const id = dv.getUint32(76 + i * 4, true);
    if (id < END) fatSectors.push(id);
  }
  let difat = dv.getUint32(68, true);
  for (let n = dv.getUint32(72, true); n > 0 && difat < END; n--) {
    const off = sector(difat);
    for (let i = 0; i < ss / 4 - 1; i++) {
      const id = dv.getUint32(off + i * 4, true);
      if (id < END) fatSectors.push(id);
    }
    difat = dv.getUint32(off + ss - 4, true);
  }
  const fat: number[] = [];
  for (const s of fatSectors) for (let i = 0; i < ss / 4; i++) fat.push(dv.getUint32(sector(s) + i * 4, true));
  const chain = (start: number): number[] => {
    const out: number[] = [];
    for (let id = start; id < END && out.length <= fat.length; id = fat[id]) out.push(id);
    return out;
  };
  const read = (start: number, size: number): Uint8Array => {
    const out = new Uint8Array(size);
    let pos = 0;
    for (const id of chain(start)) {
      if (pos >= size) break;
      const n = Math.min(ss, size - pos);
      out.set(buf.subarray(sector(id), sector(id) + n), pos);
      pos += n;
    }
    return out;
  };
  const dirIds = chain(dv.getUint32(48, true));
  for (const id of dirIds) {
    for (let e = 0; e < ss / 128; e++) {
      const off = sector(id) + e * 128;
      const nameLen = dv.getUint16(off + 64, true);
      let name = "";
      for (let i = 0; i < nameLen / 2 - 1; i++) name += String.fromCharCode(dv.getUint16(off + i * 2, true));
      if (name === "Workbook" || name === "Book") {
        const size = dv.getUint32(off + 120, true);
        if (size < dv.getUint32(56, true)) throw new Error("workbook in mini stream is not supported");
        return read(dv.getUint32(off + 116, true), size);
      }
    }
  }
  throw new Error("no Workbook stream in .xls");
}

/** Decodes an RK number. */
function rk(v: number): number {
  let n: number;
  if (v & 2) n = v >> 2;
  else {
    const b = new DataView(new ArrayBuffer(8));
    b.setUint32(4, v & 0xfffffffc, true);
    n = b.getFloat64(0, true);
  }
  return v & 1 ? n / 100 : n;
}

/** Reads the first worksheet of a BIFF8 workbook into rows of cells. */
function readFirstSheet(wb: Uint8Array): (string | number | undefined)[][] {
  const dv = new DataView(wb.buffer, wb.byteOffset, wb.byteLength);
  const sst: string[] = [];
  const rows: (string | number | undefined)[][] = [];
  const set = (r: number, c: number, v: string | number) => {
    if (!rows[r]) rows[r] = [];
    rows[r][c] = v;
  };
  const latin1 = (off: number, n: number) => {
    let s = "";
    for (let i = 0; i < n; i++) s += String.fromCharCode(wb[off + i]);
    return s;
  };
  const utf16 = (off: number, n: number) => {
    let s = "";
    for (let i = 0; i < n; i++) s += String.fromCharCode(dv.getUint16(off + i * 2, true));
    return s;
  };
  let bofs = 0;
  let pos = 0;
  while (pos + 4 <= wb.length) {
    const type = dv.getUint16(pos, true);
    const len = dv.getUint16(pos + 2, true);
    const body = pos + 4;
    pos = body + len;
    if (type === 0x0809) {
      bofs++;
      if (bofs > 2) break; // only globals + first sheet
      continue;
    }
    if (type === 0x00fc) {
      // SST plus its CONTINUE records: strings may be split across record boundaries,
      // and each continuation of character data starts with a fresh option byte.
      const parts: [number, number][] = [[body, len]];
      while (pos + 4 <= wb.length && dv.getUint16(pos, true) === 0x003c) {
        const l = dv.getUint16(pos + 2, true);
        parts.push([pos + 4, l]);
        pos += 4 + l;
      }
      let pi = 0;
      let p = parts[0][0] + 8;
      let end = parts[0][0] + parts[0][1];
      const next = () => {
        pi++;
        if (pi >= parts.length) throw new Error("SST overrun");
        p = parts[pi][0];
        end = p + parts[pi][1];
      };
      const u8 = () => {
        if (p >= end) next();
        return wb[p++];
      };
      const u16 = () => u8() | (u8() << 8);
      const u32 = () => (u16() | (u16() << 16)) >>> 0;
      const skip = (n: number) => {
        while (n > 0) {
          if (p >= end) next();
          const k = Math.min(n, end - p);
          p += k;
          n -= k;
        }
      };
      const unique = dv.getUint32(body + 4, true);
      for (let i = 0; i < unique; i++) {
        const cch = u16();
        let flags = u8();
        const runs = flags & 0x08 ? u16() : 0;
        const ext = flags & 0x04 ? u32() : 0;
        let s = "";
        let left = cch;
        while (left > 0) {
          if (p >= end) {
            next();
            flags = wb[p++]; // continuation re-states the compression flag
          }
          const wide = flags & 0x01;
          const fit = Math.min(left, Math.floor((end - p) / (wide ? 2 : 1)));
          s += wide ? utf16(p, fit) : latin1(p, fit);
          p += fit * (wide ? 2 : 1);
          left -= fit;
        }
        skip(runs * 4 + ext);
        sst.push(s);
      }
      continue;
    }
    if (bofs < 2) continue;
    if (type === 0x000a) break; // EOF of the first sheet
    if (len < 6) continue;
    const r = dv.getUint16(body, true);
    const c = dv.getUint16(body + 2, true);
    if (type === 0x00fd) set(r, c, sst[dv.getUint32(body + 6, true)] ?? "");
    else if (type === 0x0203) set(r, c, dv.getFloat64(body + 6, true));
    else if (type === 0x027e) set(r, c, rk(dv.getUint32(body + 6, true)));
    else if (type === 0x00bd) {
      const last = dv.getUint16(body + len - 2, true);
      for (let k = 0; c + k <= last; k++) set(r, c + k, rk(dv.getUint32(body + 4 + k * 6 + 2, true)));
    } else if (type === 0x0204) {
      const n = dv.getUint16(body + 6, true);
      const wide = wb[body + 8] & 1;
      set(r, c, wide ? utf16(body + 9, n) : latin1(body + 9, n));
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------

const MAX = 8000;

export default defineSource({
  id: "spain-fuel-prices",
  name: "Spain fuel prices",
  repo: "AlejandroRHR/preciosEESS",
  category: "society",
  theme: "economy",
  description:
    "Current diesel price at filling stations across Spain, from the Ministry for the Ecological Transition.",
  unit: "€/litre",
  color: "#ffcc00",
  license: "unspecified",
  async collect(ctx) {
    // datos/data_YYYY-MM-DD.zip, one per day; the newest sorts last.
    const files = (await ctx.listDir(this.repo, "main", "datos")).filter((f) =>
      /^data_\d{4}-\d\d-\d\d\.zip$/.test(f.name),
    );
    const newest = files.at(-1);
    if (!newest) throw new Error("no data_*.zip in datos/");
    const zip = unzipSync(await ctx.bytes(ctx.raw(this.repo, "main", newest.path), { maxBytes: 60_000_000 }));
    const xlsName = Object.keys(zip).find((n) => n.toLowerCase().endsWith(".xls"));
    if (!xlsName) throw new Error(`no .xls in ${newest.name}`);
    const rows = readFirstSheet(cfbWorkbook(zip[xlsName]));
    const headerRow = rows.findIndex((r) => r?.[0] === "Provincia");
    if (headerRow < 0) throw new Error("header row not found");
    const header = rows[headerRow].map((h) => String(h ?? "").trim());
    const col = (re: RegExp) => header.findIndex((h) => re.test(h));
    const C = {
      province: col(/^Provincia$/),
      town: col(/^Municipio$/),
      address: col(/^Direcci/),
      lon: col(/^Longitud/),
      lat: col(/^Latitud/),
      time: col(/^Toma de datos/),
      diesel: col(/^Precio gas.leo A$/),
      e5: col(/^Precio gasolina 95 E5$/),
      brand: col(/^R.tulo/),
    };
    if (C.lon < 0 || C.lat < 0 || C.diesel < 0) throw new Error(`missing columns in ${header.join(" | ")}`);
    const all = rows.slice(headerRow + 1).filter((r) => r && num(r[C.diesel]) !== undefined);
    // About 12 000 stations: take an even spread so the cap does not cut off whole provinces.
    const step = Math.max(1, all.length / MAX);
    const picked = [];
    for (let i = 0; i < all.length && picked.length < MAX; i += step) picked.push(all[Math.floor(i)]);
    const s = (v: unknown) => (v === undefined ? "" : String(v).trim());
    return compact(
      picked.map((r) => {
        const diesel = num(r[C.diesel]) as number;
        const e5 = num(r[C.e5]);
        const brand = C.brand >= 0 ? s(r[C.brand]) : "";
        return point(num(r[C.lon]), num(r[C.lat]), {
          title: `${brand || "Station"}, ${s(r[C.town])}`,
          value: diesel,
          label: `€${diesel.toFixed(3)} diesel`,
          extra: {
            petrol_95_e5: e5 ?? null,
            province: s(r[C.province]) || null,
            address: s(r[C.address]) || null,
            updated: C.time >= 0 ? s(r[C.time]) || null : null,
          },
        });
      }),
    );
  },
});
