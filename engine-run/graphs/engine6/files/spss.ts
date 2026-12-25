import { READ_LIMITS } from "../recipe";
import { BIG, Bytes, cell, clock, CUT, endsSaid, inflate, moment, Refused, tableOf, worded, type Column, type Held } from "./bytes";

/** SPSS .sav and .zsav: labels for the columns, words for the coded answers, and answers the file marks as missing left as gaps. */
type Var = {
  name: string;
  label: string;
  width: number;
  at: number;
  slots: number;
  form: number;
  miss: (number | string)[];
  range?: [number, number];
  labels?: Map<number, string>;
  words?: Map<string, string>;
};
const PAGES: Record<number, string> = {
  65001: "utf-8",
  1250: "windows-1250",
  1251: "windows-1251",
  1253: "windows-1253",
  1254: "windows-1254",
  1256: "windows-1256",
  932: "shift_jis",
  936: "gbk",
  949: "euc-kr",
  950: "big5",
};
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FROM = Date.UTC(1582, 9, 14);

export async function readSpss(bytes: Uint8Array, file: string): Promise<Held> {
  const r = new Bytes(bytes),
    kind = r.text(4);
  if (kind !== "$FL2" && kind !== "$FL3") throw new Refused("% isn't an SPSS data file we can read. In SPSS, save it again as .sav, or as a CSV.");
  r.go(64);
  const layout = r.v.getInt32(64, true);
  r.le = layout === 2 || layout === 3;
  r.go(72);
  const packed = r.i32();
  r.i32();
  const said = r.i32(),
    bias = r.f64();
  r.go(176);
  const raw: { name: Uint8Array; label?: Uint8Array; type: number; form: number; miss: Uint8Array[]; ranged: number }[] = [],
    sets: { of: [Uint8Array, Uint8Array][]; to: number[] }[] = [],
    extra = new Map<number, Uint8Array>();
  let page = "windows-1252";
  // The dictionary: records one after another until 999.
  for (let rec = r.i32(); ; rec = r.i32()) {
    if (rec === 999) {
      r.i32();
      break;
    }
    if (rec === 2) {
      const type = r.i32(),
        has = r.i32(),
        n = r.i32(),
        form = r.i32();
      r.i32();
      const name = r.take(8);
      let label: Uint8Array | undefined;
      if (has === 1) {
        const len = r.u32();
        label = r.take(len);
        r.step((4 - (len % 4)) % 4);
      }
      raw.push({ name, type, form, ranged: n, miss: Array.from({ length: Math.min(3, Math.abs(n)) }, () => r.take(8)), ...(label ? { label } : {}) });
    } else if (rec === 3) {
      const n = r.u32(),
        of: [Uint8Array, Uint8Array][] = [];
      for (let i = 0; i < n; i++) {
        const v = r.take(8),
          len = r.u8();
        of.push([v, r.take(len)]);
        r.step((8 - ((len + 1) % 8)) % 8);
      }
      if (r.i32() !== 4) throw new Refused(CUT);
      const m = r.u32(),
        to: number[] = [];
      for (let i = 0; i < m; i++) to.push(r.i32());
      sets.push({ of, to });
    } else if (rec === 6) r.step(r.u32() * 80);
    else if (rec === 7) {
      const sub = r.i32(),
        size = r.u32(),
        n = r.u32();
      extra.set(sub, r.take(size * n));
    } else throw new Refused(CUT);
  }
  const info = extra.get(3);
  if (info && info.length >= 32) page = PAGES[new Bytes(info, r.le).v.getInt32(28, r.le)] ?? page;
  const named = extra.get(20);
  if (named) page = new TextDecoder().decode(named).trim();
  let dec = new TextDecoder("windows-1252");
  try {
    dec = new TextDecoder(page);
  } catch {
    /* a page of letters nobody else has: the plain one reads its numbers and its English */
  }
  const say = (b?: Uint8Array) => (b ? dec.decode(b).replace(/[\0\s]+$/, "") : ""),
    f64 = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, 8).getFloat64(0, r.le);
  const pairs = (k: number) =>
    new Map(
      say(extra.get(k))
        .split(k === 13 ? "\t" : /\0?\t/)
        .map((s) => {
          const i = s.indexOf("=");
          return [s.slice(0, i).toUpperCase(), s.slice(i + 1)] as const;
        }),
    );
  const long = pairs(13),
    wide = pairs(14),
    vars: Var[] = [],
    bySlot: (Var | undefined)[] = [];
  let slot = 0,
    skip = 0;
  for (const q of raw) {
    const at = slot++;
    bySlot.push(undefined);
    if (q.type === -1 || skip > at) continue;
    const short = say(q.name),
      all = Number(wide.get(short.toUpperCase()) ?? 0) || q.type;
    if (q.type < 0 || q.type > 255 || all > 32_767) throw new Refused(CUT);
    // Text of more than 255 letters is kept as several columns of 252, one after another.
    const slots = all > 255 ? Math.floor(all / 252) * 32 + Math.ceil((all % 252) / 8) : Math.max(1, Math.ceil(q.type / 8));
    const v: Var = { name: long.get(short.toUpperCase()) || short, label: say(q.label), width: all, at, slots, form: (q.form >> 16) & 255, miss: [] };
    if (at + slots > raw.length) throw new Refused(CUT);
    if (all > 255) skip = at + slots;
    if (q.type) v.miss = q.miss.map(say);
    else {
      const m = q.miss.map(f64);
      if (q.ranged < 0) {
        v.range = [m[0]!, m[1]!];
        v.miss = m.slice(2);
      } else v.miss = m;
    }
    vars.push(v);
    bySlot[at] = v;
  }
  for (const s of sets)
    for (const i of s.to) {
      const v = bySlot[i - 1];
      if (!v) continue;
      if (v.width) v.words = new Map(s.of.map(([k, l]) => [say(k), say(l)]));
      else v.labels = new Map(s.of.map(([k, l]) => [f64(k), say(l)]));
    }
  if (!vars.length || !slot) throw new Refused("% has no columns in it.");

  const wanted = vars.filter((v) => !v.name.startsWith("$")),
    size = slot * 8,
    limit = Math.min(READ_LIMITS.rows, Math.floor(READ_LIMITS.cells / Math.min(READ_LIMITS.columns, wanted.length)));
  // Every row is `slot` pieces of eight bytes. Only as many rows are made as the bytes can really hold.
  let body = bytes.subarray(r.at),
    n: number,
    data: Uint8Array;
  if (kind === "$FL3" || packed === 2) body = await blocks(r);
  if (!packed) {
    n = Math.floor(body.length / size);
    data = body;
    if (said > n) throw new Refused(CUT);
    if (said >= 0) n = said;
  } else {
    const most = Math.min(said >= 0 ? said : limit, limit, Math.floor(READ_LIMITS.unpackedBytes / size));
    let out = new Uint8Array(Math.min(most * size, Math.max(size, body.length * 8)) || size),
      o = 0,
      i = 0,
      done = false;
    const end = most * size,
      dv = new DataView(new ArrayBuffer(8));
    const put = (b: Uint8Array) => {
        if (o + 8 > out.length) {
          const big = new Uint8Array(Math.min(end, out.length * 2));
          big.set(out);
          out = big;
        }
        out.set(b, o);
        o += 8;
      },
      eight = new Uint8Array(dv.buffer),
      blank = new Uint8Array(8).fill(32),
      none = new Uint8Array(8);
    new DataView(none.buffer).setFloat64(0, -Number.MAX_VALUE, r.le);
    while (!done && o < end) {
      if (i + 8 > body.length) {
        if (said >= 0) throw new Refused(CUT);
        break;
      }
      const codes = body.subarray(i, i + 8);
      i += 8;
      for (const c of codes) {
        if (o >= end || c === 252) {
          done = true;
          break;
        }
        if (!c) continue;
        if (c === 253) {
          if (i + 8 > body.length) throw new Refused(CUT);
          put(body.subarray(i, i + 8));
          i += 8;
        } else if (c === 254) put(blank);
        else if (c === 255) put(none);
        else {
          dv.setFloat64(0, c - bias, r.le);
          put(eight);
        }
      }
    }
    n = Math.floor(o / size);
    data = out;
    if (said > n && n < limit) throw new Refused(CUT);
  }
  const rows = Math.min(n, limit),
    dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let missing = 0;
  const scales: string[] = [],
    names = new Set<string>();
  const cols = wanted.map((v): Column => {
    const base = { name: v.label || v.name, code: v.name };
    if (v.width)
      return {
        ...base,
        ...(v.words?.size ? { order: [...new Set(v.words.values())] } : {}),
        at: (i) => {
          const a = i * size + v.at * 8;
          let s = "";
          if (v.width > 255)
            for (let k = 0; k * 252 < v.width; k++) s += dec.decode(data.subarray(a + k * 256, a + k * 256 + Math.min(255, v.width - k * 252)));
          else s = dec.decode(data.subarray(a, a + v.width));
          s = s.replace(/[\0\s]+$/, "");
          return v.miss.includes(s) ? "" : (v.words?.get(s) ?? s);
        },
      };
    const x = new Float64Array(rows);
    for (let i = 0; i < rows; i++) {
      const q = dv.getFloat64(i * size + v.at * 8, r.le);
      if (q === -Number.MAX_VALUE) x[i] = NaN;
      else if (v.miss.includes(q) || (v.range && q >= v.range[0] && q <= v.range[1])) {
        x[i] = NaN;
        missing++;
        if (v.labels?.get(q)) names.add(v.labels.get(q)!);
      } else x[i] = q;
    }
    const real = v.labels && new Map([...v.labels].filter(([q]) => !v.miss.includes(q) && !(v.range && q >= v.range[0] && q <= v.range[1]))),
      order = worded(real, x),
      f = v.form,
      date = [20, 22, 23, 24, 28, 29, 30, 38, 39, 41].includes(f),
      time = f === 21 || f === 25 || f === 40;
    if (!order) endsSaid(base.name, real, scales);
    return {
      ...base,
      ...(order ? { order } : {}),
      at: (i) => {
        const q = x[i]!;
        return Number.isNaN(q)
          ? ""
          : order
            ? v.labels!.get(q)!
            : date
              ? moment(FROM + q * 1000)
              : time
                ? clock(q)
                : f === 26
                  ? (DAYS[q - 1] ?? cell(q))
                  : f === 27
                    ? (MONTHS[q - 1] ?? cell(q))
                    : cell(q);
      },
    };
  });
  const problems: string[] = [],
    notes = [
      ...scales,
      ...(missing
        ? [
            `${missing.toLocaleString("en-GB")} ${missing === 1 ? "answer" : "answers"} the file marks as missing${names.size ? `, such as "${[...names][0]!.slice(0, 40)}",` : ""} ${missing === 1 ? "is left as a gap" : "are left as gaps"}.`,
          ]
        : []),
    ];
  const t = tableOf(cols, rows, file, problems, { notes });
  if (said > rows) t.more = said;
  return { tables: [t], problems };
}

/** A .zsav keeps its rows in zlib blocks, listed at the end of the file. */
async function blocks(r: Bytes): Promise<Uint8Array> {
  r.u64();
  const list = r.u64();
  r.go(list);
  r.step(16);
  r.i32();
  const n = r.u32(),
    parts: Uint8Array[] = [];
  let size = 0;
  if (n * 24 > r.left) throw new Refused(CUT);
  for (let i = 0; i < n; i++) {
    r.u64();
    const at = r.u64(),
      full = r.u32(),
      len = r.u32();
    if (size + full > READ_LIMITS.unpackedBytes) throw new Refused(BIG);
    if (at + len > r.b.length) throw new Refused(CUT);
    const p = await inflate(r.b.subarray(at, at + len), "deflate", READ_LIMITS.unpackedBytes - size);
    size += p.length;
    parts.push(p);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
