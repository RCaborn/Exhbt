import { READ_LIMITS } from "../recipe";
import { Bytes, cell, clock, CUT, either, inflate, largest, moment, Refused, tableOf, type Column, type Found, type Held } from "./bytes";

/**
 * R's .rds (one object) and .RData (a whole workspace). Only values are read: a function in the file is
 * stepped over and never run. Every data frame becomes a table, wherever in a list it sits.
 */
type Val = { t: number; v?: Float64Array | Int32Array; s?: (string | null)[]; l?: Val[]; name?: string; tags?: string[]; a?: Map<string, Val> };
const NIL: Val = { t: 0 },
  NA = -2_147_483_648,
  DEEP = 200,
  MOST = 4_000_000,
  SAVE = "In R, run write.csv() on the table you need and add that file.";

export async function readR(bytes: Uint8Array, file: string): Promise<Held> {
  let b = bytes;
  const lead = (q: Uint8Array, n = 6) => new TextDecoder("latin1").decode(q.subarray(0, n));
  if (b[0] === 0x1f && b[1] === 0x8b) b = await inflate(b, "gzip");
  else if (lead(b, 3) === "BZh" || lead(b).slice(1, 5) === "7zXZ")
    throw new Refused(`% is packed with ${lead(b, 3) === "BZh" ? "bzip2" : "xz"}, which can't be opened here. ${SAVE}`);
  const work = /^RD[XA][23]\n/.test(lead(b));
  if (work) b = b.subarray(5);
  if (lead(b, 2) !== "X\n") throw new Refused(`% isn't an R file we can read. ${SAVE}`);
  const r = new Unpack(b.subarray(2)),
    problems: string[] = [],
    tables: Found[] = [];
  r.start();
  // A workspace is a chain of named objects. What was read before one we can't follow is kept.
  let odd = false;
  const top: [string, Val][] = [];
  if (!work) top.push(["", r.item(0)]);
  else
    try {
      for (;;) {
        const f = r.b.i32();
        if ((f & 255) !== 2) break;
        if (f & 512) r.item(1);
        const name = f & 1024 ? (r.item(1).name ?? "") : "";
        top.push([name, r.item(1)]);
      }
    } catch (e) {
      if (!top.length) throw e;
      odd = true;
    }
  const seek = (name: string, v: Val, deep: number) => {
    if (tables.length >= 60) return;
    const t = frame(v, file, problems);
    if (t) {
      if (t.rows.length) tables.push({ ...t, ...(name ? { part: name } : {}) });
      return;
    }
    // A fitted model is a list too, of its own workings.
    if (v.t === 19 && deep < 4 && !v.a?.get("class"))
      (v.l ?? []).slice(0, 200).forEach((q, i) => {
        const n = v.a?.get("names")?.s?.[i] ?? "";
        seek([name, n].filter(Boolean).join(", "), q, deep + 1);
      });
  };
  for (const [n, v] of top) seek(n, v, 0);
  if (odd) problems.push(`Part of ${file} couldn't be read. What came before it was.`);
  if (!tables.length) throw new Refused('% has no data frame in it. In R, save the table itself: saveRDS(your_table, "table.rds").');
  return { tables: largest(tables, file, problems), problems };
}

class Unpack {
  b: Bytes;
  refs: Val[] = [];
  made = 0;
  constructor(b: Uint8Array) {
    this.b = new Bytes(b, false);
  }
  start() {
    const v = this.b.i32();
    this.b.step(8);
    if (v === 3) this.b.step(this.b.u32());
    else if (v !== 2) throw new Refused(CUT);
  }
  /** How many things follow. Each takes at least `each` bytes, so a count the file has no room for is a lie. */
  len(each: number) {
    const n = this.b.i32();
    if (n < 0 || n * each > this.b.left) throw new Refused(CUT);
    return n;
  }
  strings() {
    this.b.i32();
    for (let n = this.len(4); n > 0; n--) this.item(1);
  }
  keep(v: Val) {
    this.refs.push(v);
    return v;
  }
  attrs(v: Val, deep: number): Val {
    const q = this.item(deep + 1);
    if (q.tags) v.a = new Map(q.tags.map((t, i) => [t, q.l![i]!]));
    return v;
  }
  item(deep: number): Val {
    if (deep > DEEP || ++this.made > MOST) throw new Refused(`% is packed too deeply to read here. ${SAVE}`);
    const b = this.b,
      f = b.i32(),
      t = f & 255,
      end = (v: Val) => (f & 512 ? this.attrs(v, deep) : v);
    switch (t) {
      case 254:
      case 253:
      case 252:
      case 251:
      case 250:
      case 242:
      case 241:
        return NIL;
      case 255:
        return this.refs[(f >> 8) - 1 >= 0 ? (f >> 8) - 1 : b.i32() - 1] ?? NIL;
      case 247:
      case 248:
      case 249:
        this.strings();
        return this.keep(NIL);
      case 1:
        return this.keep({ t, name: this.item(deep + 1).name ?? "" });
      case 4: {
        const e = this.keep({ t });
        b.i32();
        for (let i = 0; i < 4; i++) this.item(deep + 1);
        return e;
      }
      case 2:
      case 3:
      case 5:
      case 6:
      case 17:
      case 239:
      case 240: {
        // A chain is walked, not climbed: a list of a million pairs is no deeper than one.
        const l: Val[] = [],
          tags: string[] = [];
        let g = f,
          any = false;
        for (;;) {
          const k = g & 255;
          if (![2, 3, 5, 6, 17].includes(k)) {
            if (k !== 254) {
              b.at -= 4;
              this.item(deep + 1);
            }
            break;
          }
          if (++this.made > MOST) throw new Refused(CUT);
          if (g & 512) this.item(deep + 1);
          let tag = "";
          if (g & 1024) {
            tag = this.item(deep + 1).name ?? "";
            any = true;
          }
          l.push(this.item(deep + 1));
          tags.push(tag);
          g = b.i32();
        }
        return { t: 2, l, ...(any ? { tags } : {}) };
      }
      case 7:
      case 8:
        b.step(b.u32());
        return NIL;
      case 9: {
        const n = b.i32();
        if (n === -1) return { t };
        const q = b.take(n);
        return { t, name: either.decode(q) };
      }
      case 10:
      case 13: {
        const n = this.len(4),
          v = new Int32Array(n);
        for (let i = 0; i < n; i++) v[i] = b.i32();
        return end({ t, v });
      }
      case 14: {
        const n = this.len(8),
          v = new Float64Array(n);
        for (let i = 0; i < n; i++) v[i] = b.f64();
        return end({ t, v });
      }
      case 15:
        b.step(this.len(16) * 16);
        return end({ t });
      case 16: {
        const n = this.len(4),
          s = Array.from({ length: n }, () => {
            this.made--;
            return this.item(deep + 1).name ?? null;
          });
        return end({ t, s });
      }
      case 19:
      case 20: {
        const n = this.len(4),
          l: Val[] = [];
        for (let i = 0; i < n; i++) l.push(this.item(deep + 1));
        return end({ t: 19, l });
      }
      case 21: {
        const reps = this.len(4);
        this.code(deep + 1, reps);
        return end({ t });
      }
      case 22: {
        const e = this.keep({ t });
        this.item(deep + 1);
        this.item(deep + 1);
        return end(e);
      }
      case 23: {
        const e = this.keep({ t });
        return end(e);
      }
      case 24:
        b.step(b.u32());
        return end({ t });
      case 25:
        return end({ t });
      case 238:
        return this.short(deep);
    }
    throw new Refused(CUT);
  }
  /** Vectors R writes in brief: 1:1000 as three numbers, numbers waiting to be turned into words, or a vector in a wrapper. */
  short(deep: number): Val {
    const info = this.item(deep + 1),
      state = this.item(deep + 1),
      v = this.attrs({ t: 0 }, deep),
      kind = info.l?.[0]?.name ?? "",
      from = state.v;
    if (/^compact_(?:int|real)seq$/.test(kind) && from && from.length > 2) {
      const n = from[0]!;
      if (!(n >= 0) || n > READ_LIMITS.cells) throw new Refused(CUT);
      return { ...v, t: kind.includes("int") ? 13 : 14, v: Float64Array.from({ length: n }, (_, i) => from[1]! + i * from[2]!) };
    }
    const inner = state.l?.[0] ?? state;
    if (kind === "deferred_string") return { ...v, t: 16, s: Array.from(inner.v ?? [], (x) => (Number.isNaN(x) || x === NA ? null : cell(x, 15))) };
    if (kind.startsWith("wrap_")) return { ...inner, ...(v.a ? { a: v.a } : {}) };
    throw new Refused(CUT);
  }
  /** A compiled function's workings, stepped over so that the tables saved after it can be reached. */
  code(deep: number, reps: number) {
    if (deep > DEEP) throw new Refused(CUT);
    this.item(deep + 1);
    for (let n = this.len(4); n > 0; n--) {
      const t = this.b.i32();
      if (t === 21) this.code(deep + 1, reps);
      else if ([6, 2, 244, 243, 240, 239].includes(t)) this.lang(t, deep + 1);
      else this.item(deep + 1);
    }
  }
  lang(first: number, deep: number) {
    for (let t = first; ; t = this.b.i32()) {
      if (deep > DEEP || ++this.made > MOST) throw new Refused(CUT);
      if (t === 243) {
        this.b.i32();
        return;
      }
      if (![6, 2, 244, 240, 239].includes(t)) {
        this.item(deep + 1);
        return;
      }
      let k = t;
      if (k === 244) {
        this.b.i32();
        k = this.b.i32();
      }
      if (k === 240 || k === 239) this.item(deep + 1);
      this.item(deep + 1);
      this.lang(this.b.i32(), deep + 1);
    }
  }
}

/** A data frame, a matrix or a table of counts as rows of cells. */
function frame(v: Val, file: string, problems: string[]): Found | null {
  const kinds = v.a?.get("class")?.s ?? [],
    names = v.a?.get("names")?.s,
    dim = v.a?.get("dim")?.v;
  if (v.t === 19 && kinds.includes("data.frame") && names) {
    const cols: Column[] = [],
      own = v.a!.get("row.names");
    let n = Math.max(0, ...(v.l ?? []).map((q) => q.v?.length ?? q.s?.length ?? 0));
    if (own?.s && !own.s.every((q, i) => q === String(i + 1))) cols.push({ name: " ", at: (i) => own.s![i] ?? "" });
    (v.l ?? []).forEach((q, i) => {
      const code = names[i] ?? `V${i + 1}`,
        wide = q.a?.get("dim")?.v,
        label = q.a?.get("label")?.s?.[0];
      if (wide && wide.length === 2 && q.v) {
        n = wide[0]!;
        for (let k = 0; k < Math.min(60, wide[1]!); k++) cols.push({ name: `${code} ${k + 1}`, at: (r) => cell(q.v![k * n + r]!) });
        return;
      }
      const c = column(q);
      if (c) cols.push({ name: label || code, code, ...c });
    });
    return cols.length ? tableOf(cols, n, file, problems) : null;
  }
  if (dim && dim.length === 2 && (v.v || v.s) && dim[0]! > 1 && dim[0]! * dim[1]! === (v.v ?? v.s)!.length) {
    const both = v.a!.get("dimnames")?.l ?? [],
      n = dim[0]!,
      c = column({ ...v, a: undefined })!,
      side = both[0]?.s,
      said = v.a!.get("dimnames")?.a?.get("names")?.s;
    return tableOf(
      [
        ...(side ? [{ name: said?.[0] || " ", at: (i: number) => side[i] ?? "" }] : []),
        ...Array.from({ length: dim[1]! }, (_, k) => ({ name: both[1]?.s?.[k] ?? `Column ${k + 1}`, at: (i: number) => c.at(k * n + i) })),
      ],
      n,
      file,
      problems,
    );
  }
  return null;
}
/** A moment by the clock it was taken on. R writes no place when it was the clock of the person's own computer. */
function timeIn(zone: string): (s: number) => string {
  if (/^(?:UTC|GMT)$/.test(zone)) return (s) => moment(s * 1000);
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium", ...(zone ? { timeZone: zone } : {}) });
  } catch {
    return (s) => moment(s * 1000);
  }
  return (s) =>
    Math.abs(s) < 8.64e12
      ? f
          .format(s * 1000)
          .replace(" 00:00:00", "")
          .replace(" ", "T")
      : "";
}
function column(q: Val): { order?: string[]; at: (i: number) => string } | null {
  const kinds = q.a?.get("class")?.s ?? [],
    v = q.v;
  if (q.s) return { at: (i) => q.s![i] ?? "" };
  if (!v) return null;
  const x = (i: number) => {
      const n = v[i];
      return n === undefined || Number.isNaN(n) || (n === NA && q.t !== 14) ? NaN : n;
    },
    give = (f: (n: number) => string) => ({
      at: (i: number) => {
        const n = x(i);
        return Number.isNaN(n) ? "" : f(n);
      },
    });
  const levels = q.a?.get("levels")?.s;
  if (levels) return { order: levels.filter((s): s is string => !!s), ...give((n) => levels[n - 1] ?? "") };
  if (kinds.includes("Date")) return give((n) => moment(n * 864e5));
  if (kinds.includes("POSIXct")) return give(timeIn(q.a!.get("tzone")?.s?.[0] ?? ""));
  if (kinds.includes("hms")) return give(clock);
  if (q.t === 10) return give((n) => (n ? "yes" : "no"));
  // Columns that came from SPSS through haven keep their labels: 4 is "Agree".
  const set = q.a?.get("labels"),
    says = set?.a?.get("names")?.s;
  if (set?.v && says) {
    const m = new Map([...set.v].map((n, i) => [n, says[i] ?? ""]));
    let all = true;
    for (let i = 0; i < v.length && all; i++) {
      const n = x(i);
      if (!Number.isNaN(n) && !m.has(n)) all = false;
    }
    if (all) return { order: [...m].sort((a, b) => a[0] - b[0]).map((p) => p[1]), ...give((n) => m.get(n)!) };
  }
  return give((n) => cell(n));
}
