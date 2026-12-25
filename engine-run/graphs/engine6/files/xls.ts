import { READ_LIMITS } from "../recipe";
import { formatOf, numberShown } from "../shown";
import { Bytes, cell, CUT, moment, Refused } from "./bytes";
import type { Book, Sheet } from "./sheets";

/** The .xls of Excel 97 to 2003: a small disk in a file, with one stream of records on it. Cells and sheet names only. */
const FREE = 0xfffffff0,
  DATES = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

/** Follows a stream from sector to sector. A chain that is longer than the file has sectors goes round in a ring. */
function book(b: Uint8Array): Uint8Array {
  const r = new Bytes(b),
    v = r.v;
  if (b.length < 1024) throw new Refused(CUT);
  const shift = v.getUint16(30, true);
  if (shift !== 9 && shift !== 12) throw new Refused(CUT);
  const size = 2 ** shift,
    per = size / 4,
    sector = (i: number) => {
      const a = (i + 1) * size;
      if (a >= b.length) throw new Refused(CUT);
      return a;
    },
    word = (a: number) => {
      if (a + 4 > b.length) throw new Refused(CUT);
      return v.getUint32(a, true);
    },
    most = Math.ceil(b.length / size);
  const fats: number[] = [];
  for (let i = 0; i < 109; i++) {
    const s = word(76 + i * 4);
    if (s < FREE) fats.push(s);
  }
  let next = word(68);
  for (let k = 0; next < FREE && k < most; k++) {
    const a = sector(next);
    for (let i = 0; i < per - 1; i++) {
      const s = word(a + i * 4);
      if (s < FREE) fats.push(s);
    }
    next = word(a + (per - 1) * 4);
  }
  const follow = (first: number, step: (i: number) => number, piece: (i: number) => Uint8Array, limit: number) => {
    const parts: Uint8Array[] = [];
    let i = first;
    for (; i < FREE; i = step(i)) {
      if (parts.length > limit) throw new Refused(CUT);
      parts.push(piece(i));
    }
    const n = parts.reduce((a, p) => a + p.length, 0),
      out = new Uint8Array(n);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  };
  const big = (first: number) =>
    follow(
      first,
      (i) => {
        const f = fats[Math.floor(i / per)];
        if (f === undefined) throw new Refused(CUT);
        return word(sector(f) + (i % per) * 4);
      },
      (i) => b.subarray(sector(i), sector(i) + size),
      most,
    );
  const dir = new Bytes(big(word(48))),
    files = new Map<string, { first: number; size: number }>();
  let root = { first: FREE, size: 0 };
  for (let a = 0; a + 128 <= dir.b.length; a += 128) {
    const len = dir.v.getUint16(a + 64, true);
    if (len < 2 || len > 64) continue;
    const name = new TextDecoder("utf-16le").decode(dir.b.subarray(a, a + len - 2)),
      f = { first: dir.v.getUint32(a + 116, true), size: dir.v.getUint32(a + 120, true) };
    if (dir.b[a + 66] === 5) root = f;
    else files.set(name, f);
  }
  if (files.has("EncryptedPackage")) throw new Refused(LOCKED);
  const f = files.get("Workbook");
  if (!f)
    throw new Refused(
      files.has("Book")
        ? "% is from Excel 95 or before. Open it in Excel, save it as .xlsx and add that."
        : "% isn't an Excel file we can read. Save it as .xlsx or .csv and add it again.",
    );
  if (f.size >= word(56)) return big(f.first).subarray(0, f.size);
  const small = big(root.first),
    table = new Bytes(big(word(60)));
  return follow(
    f.first,
    (i) => {
      if (i * 4 + 4 > table.b.length) throw new Refused(CUT);
      return table.v.getUint32(i * 4, true);
    },
    (i) => small.subarray(i * 64, i * 64 + 64),
    small.length / 64,
  ).subarray(0, f.size);
}
const LOCKED = "% is locked with a password. Save a copy without one and add that.";

export function readXls(bytes: Uint8Array, file: string): Book {
  const b = new Bytes(book(bytes)),
    v = b.v,
    codes = new Map<number, string>(),
    forms: number[] = [],
    sheets: { name: string; at: number; hidden: boolean }[] = [],
    problems: string[] = [];
  let shared: string[] = [],
    late = false;
  /** Each record in turn: what it is, where it starts and how long it is. */
  const next = () => {
    if (b.left < 4) return null;
    const id = b.u16(),
      n = b.u16();
    const at = b.step(n);
    return { id, at, n };
  };
  const short = (at: number, wide: 1 | 2, end: number) => {
    const n = wide === 1 ? b.b[at]! : v.getUint16(at, true),
      two = b.b[at + wide]! & 1;
    return letters(b.b.subarray(at + wide + 1, Math.min(end, at + wide + 1 + n * (two ? 2 : 1))), !!two);
  };
  for (let q = next(), first = true; q && q.id !== 0x0a; q = next()) {
    if (first && (q.id !== 0x809 || v.getUint16(q.at, true) !== 0x600))
      throw new Refused("% is from Excel 95 or before. Open it in Excel, save it as .xlsx and add that.");
    first = false;
    if (q.id === 0x2f) throw new Refused(LOCKED);
    if (q.id === 0x85 && q.n > 8) {
      if (!b.b[q.at + 5]) sheets.push({ at: v.getUint32(q.at, true), hidden: (b.b[q.at + 4]! & 3) !== 0, name: short(q.at + 6, 1, q.at + q.n) });
    } else if (q.id === 0x41e && q.n > 5) codes.set(v.getUint16(q.at, true), short(q.at + 2, 2, q.at + q.n));
    else if (q.id === 0xe0 && q.n > 4) forms.push(v.getUint16(q.at + 2, true));
    else if (q.id === 0x22 && q.n > 1) late = b.b[q.at] === 1;
    else if (q.id === 0xfc) {
      const parts = [b.b.subarray(q.at, q.at + q.n)];
      for (;;) {
        const here = b.at,
          c = next();
        if (c?.id !== 0x3c) {
          b.at = here;
          break;
        }
        parts.push(b.b.subarray(c.at, c.at + c.n));
      }
      shared = strings(parts);
    }
  }
  const date = forms.map((f) => {
      const code = (codes.get(f) ?? "").replace(/"[^"]*"|\[(?!(?:h+|m+|s+)\])[^\]]*\]|\\./gi, "");
      return DATES.has(f) || /[dy]/i.test(code) || /m{3}|h|m\]?:s|\[s/i.test(code);
    }),
    shows = forms.map((f) => formatOf(f, codes));
  const open = sheets.filter((s) => !s.hidden),
    out: Sheet[] = [];
  if (open.length > READ_LIMITS.sheets) problems.push(`${file} has ${open.length} sheets. The first ${READ_LIMITS.sheets} were read.`);
  for (const s of open.slice(0, READ_LIMITS.sheets)) {
    const rows = new Map<number, { kept: string[]; look: string[] }>(),
      merges: Sheet["merges"] = [];
    let cells = 0,
      waits: [number, number] | null = null,
      deep = 0;
    const lost = new Set<number>();
    b.go(s.at);
    const put = (r: number, c: number, text: string, look = text) => {
      if (c >= READ_LIMITS.columns || !text) return;
      if (cells >= READ_LIMITS.cells) {
        if (!rows.has(r)) lost.add(r);
        return;
      }
      let q = rows.get(r);
      if (!q) {
        q = { kept: [], look: [] };
        rows.set(r, q);
      }
      q.kept[c] = text;
      q.look[c] = look;
      cells++;
    };
    const number = (r: number, c: number, form: number, n: number) => {
      if (date[form] && n > 0 && n < 2_958_466) put(r, c, moment((n + (late ? 1462 : 0) - 25_569) * 864e5));
      else put(r, c, cell(n), Number.isFinite(n) ? numberShown(n, shows[form] ?? "") : "");
    };
    const rk = (q: number) => {
      let n: number;
      if (q & 2) n = q >> 2;
      else {
        TEN.setInt32(4, 0, true);
        TEN.setInt32(0, 0, true);
        TEN.setInt32(4, q & ~3, true);
        n = TEN.getFloat64(0, true);
      }
      return q & 1 ? n / 100 : n;
    };
    for (let q = next(); q; q = next()) {
      const a = q.at;
      if (q.id === 0x809) {
        deep++;
        continue;
      }
      if (q.id === 0x0a) {
        if (--deep <= 0) break;
        continue;
      }
      if (deep > 1) continue; // a chart inside the sheet
      if (q.id === 0xe5) {
        for (let i = 0; i < Math.min(2000, Math.floor((q.n - 2) / 8)); i++) {
          const p = a + 2 + i * 8;
          merges.push({ r0: v.getUint16(p, true) + 1, r1: v.getUint16(p + 2, true) + 1, c0: v.getUint16(p + 4, true), c1: v.getUint16(p + 6, true) });
        }
        continue;
      }
      if (q.id === 0x207 && waits && q.n > 2) {
        put(waits[0], waits[1], short(a, 2, a + q.n));
        waits = null;
        continue;
      }
      if (q.n < 8 || ![0xfd, 0x203, 0x27e, 0xbd, 0x06, 0x205, 0x204].includes(q.id)) continue;
      const r = v.getUint16(a, true),
        c = v.getUint16(a + 2, true),
        form = v.getUint16(a + 4, true);
      if (q.id === 0xfd && q.n >= 10) put(r, c, shared[v.getUint32(a + 6, true)] ?? "");
      else if (q.id === 0x203 && q.n >= 14) number(r, c, form, v.getFloat64(a + 6, true));
      else if (q.id === 0x27e && q.n >= 10) number(r, c, form, rk(v.getInt32(a + 6, true)));
      else if (q.id === 0xbd)
        for (let i = 0; 4 + i * 6 + 6 <= q.n - 2; i++) number(r, c + i, v.getUint16(a + 4 + i * 6, true), rk(v.getInt32(a + 6 + i * 6, true)));
      else if (q.id === 0x205) {
        if (!b.b[a + 7]) put(r, c, b.b[a + 6] ? "yes" : "no");
      } else if (q.id === 0x204 && q.n > 8) put(r, c, short(a + 6, 2, a + q.n));
      else if (q.id === 0x06 && q.n >= 14) {
        if (v.getUint16(a + 12, true) === 0xffff) {
          const k = b.b[a + 6];
          if (k === 0) waits = [r, c];
          else if (k === 1) put(r, c, b.b[a + 8] ? "yes" : "no");
        } else number(r, c, form, v.getFloat64(a + 6, true));
      }
    }
    const order = [...rows].sort((x, y) => x[0] - y[0]);
    out.push({
      name: s.name,
      at: order.map((q) => q[0] + 1),
      rows: order.map((q) => Array.from(q[1].kept, (c) => c ?? "")),
      shown: order.slice(0, 200).map((q) => Array.from(q[1].look, (c) => c ?? "")),
      more: lost.size,
      merges,
    });
  }
  return { sheets: out, problems };
}
const TEN = new DataView(new ArrayBuffer(8)),
  WIDE = new TextDecoder("utf-16le");
/** One byte a letter, the first 256 of Unicode, or two. */
const letters = (b: Uint8Array, two: boolean) => {
  if (two) return WIDE.decode(b);
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return s;
};

/** The words every sheet shares. A string may break off at the end of one record and go on in the next, where a new byte says how its letters are kept. */
function strings(parts: Uint8Array[]): string[] {
  let p = 0,
    i = 8;
  const out: string[] = [],
    n = parts[0]!.length >= 8 ? new DataView(parts[0]!.buffer, parts[0]!.byteOffset).getUint32(4, true) : 0;
  const byte = (): number => {
      while (parts[p] && i >= parts[p]!.length) {
        p++;
        i = 0;
      }
      if (!parts[p]) throw new Refused(CUT);
      return parts[p]![i++]!;
    },
    u16 = () => byte() + byte() * 256,
    u32 = () => u16() + u16() * 65_536;
  while (out.length < n) {
    if (!parts[p] || (p === parts.length - 1 && i >= parts[p]!.length)) break;
    let left = u16();
    const f = byte(),
      runs = f & 8 ? u16() : 0,
      extra = f & 4 ? u32() : 0;
    let two = !!(f & 1),
      s = "";
    while (left > 0) {
      if (parts[p] && i >= parts[p]!.length) {
        p++;
        i = 0;
        if (!parts[p]) throw new Refused(CUT);
        two = !!(parts[p]![i++]! & 1);
      }
      const b = parts[p]!,
        take = Math.min(left, Math.floor((b.length - i) / (two ? 2 : 1)));
      if (take < 1) throw new Refused(CUT);
      s += letters(b.subarray(i, i + take * (two ? 2 : 1)), two);
      i += take * (two ? 2 : 1);
      left -= take;
    }
    for (let skip = runs * 4 + extra; skip > 0; ) {
      if (!parts[p]) throw new Refused(CUT);
      const t = Math.min(skip, parts[p]!.length - i);
      i += t;
      skip -= t;
      if (skip > 0) {
        p++;
        i = 0;
      }
    }
    out.push(s);
  }
  return out;
}
