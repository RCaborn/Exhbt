import { squash } from "../num";
import { READ_LIMITS } from "../recipe";
import { Refused } from "../zip";

/**
 * What the readers of other programs' files share: bytes read with a check on every step, unpacking
 * that stops at a cap, and columns turned into a table of the cells a person would see. Every file is
 * untrusted: a length it gives is held against the bytes that are really there before anything is made
 * to that length.
 */

export { Refused };
export const CUT = "% stops part of the way through. Copy it or download it again, then add it.";

/** One table out of a file: the headings a person reads, and beside them the short names and the order of the answers. */
export type Found = {
  part?: string;
  head: string[];
  rows: string[][];
  more?: number;
  caption?: string;
  notes?: string[];
  /** The column's short name in the file, "Q7_3", where the heading is its label. */
  codes?: (string | undefined)[];
  /** The answers in the file's own order: "Strongly disagree" to "Strongly agree". */
  order?: (string[] | undefined)[];
  /** For a column that holds a chart's error bars, the heading of the column they are on. */
  errors?: (string | undefined)[];
  /** The lines of a map file, coasts, rivers and borders, each as x, y, x, y in the file's own degrees or metres. */
  lines?: number[][];
};
export type Held = { tables: Found[]; problems: string[] };

export type Letters = { decode: (b: Uint8Array) => string };
/** Text from before files said how their letters were kept: read as today's, and as Windows' where that can't be right. */
const NOW = new TextDecoder("utf-8", { fatal: true }),
  THEN = new TextDecoder("windows-1252");
export const either: Letters = {
  decode: (b) => {
    try {
      return NOW.decode(b);
    } catch {
      return THEN.decode(b);
    }
  },
};

/** Reads forward through bytes. Going past the end is a file cut short, never a wait or a guess. */
export class Bytes {
  at = 0;
  v: DataView;
  constructor(
    readonly b: Uint8Array,
    public le = true,
    readonly dec: Letters = new TextDecoder("utf-8"),
  ) {
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  }
  get left() {
    return this.b.length - this.at;
  }
  /** Where the next n bytes start, once they are known to be there. */
  step(n: number): number {
    if (!(n >= 0) || n > this.left) throw new Refused(CUT);
    const a = this.at;
    this.at += n;
    return a;
  }
  go(to: number) {
    if (!(to >= 0) || to > this.b.length) throw new Refused(CUT);
    this.at = to;
  }
  u8() {
    return this.b[this.step(1)]!;
  }
  u16() {
    return this.v.getUint16(this.step(2), this.le);
  }
  i32() {
    return this.v.getInt32(this.step(4), this.le);
  }
  u32() {
    return this.v.getUint32(this.step(4), this.le);
  }
  f64() {
    return this.v.getFloat64(this.step(8), this.le);
  }
  /** Eight bytes as a whole number. One too big to count with is a lie about a length. */
  u64() {
    const a = this.step(8),
      lo = this.v.getUint32(this.le ? a : a + 4, this.le),
      hi = this.v.getUint32(this.le ? a + 4 : a, this.le);
    if (hi > 0x1fffff) throw new Refused(CUT);
    return hi * 2 ** 32 + lo;
  }
  take(n: number) {
    const a = this.step(n);
    return this.b.subarray(a, a + n);
  }
  text(n: number, dec = this.dec) {
    return dec.decode(this.take(n));
  }
  /** Text in a field of n bytes that ends at its first zero. */
  field(n: number, dec = this.dec) {
    const s = this.take(n),
      z = s.indexOf(0);
    return dec.decode(z < 0 ? s : s.subarray(0, z));
  }
}

/** Unpacks gzip or zlib, and stops as soon as more comes out than the cap. */
export async function inflate(b: Uint8Array, how: "gzip" | "deflate", cap: number = READ_LIMITS.unpackedBytes): Promise<Uint8Array> {
  const r = new Blob([b as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream(how)).getReader(),
    parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    let q;
    try {
      q = await r.read();
    } catch {
      throw new Refused(CUT);
    }
    if (q.done) break;
    size += q.value.length;
    if (size > cap) {
      void r.cancel().catch(() => {});
      throw new Refused(BIG);
    }
    parts.push(q.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
export const BIG = "% is too big to read here. Save the columns you need as a CSV and add that.";

/** A number as a cell: none of the noise a sum leaves behind, and a gap where there is none. */
export const cell = (n: number, digits = 12): string => (Number.isFinite(n) ? String(Number(n.toPrecision(digits))) : "");
/** A moment as a cell, the way a sheet's date is read: "2024-03-05", or "2024-03-05T09:30:00". */
export const moment = (ms: number): string =>
  Math.abs(ms) < 8.64e15
    ? new Date(Math.round(ms))
        .toISOString()
        .replace(/T00:00:00\.000Z$/, "")
        .replace(/\.\d+Z$/, "")
    : "";
/** Seconds as "09:30:00". */
export const clock = (s: number): string => {
  if (!Number.isFinite(s)) return "";
  const t = Math.round(Math.abs(s)),
    two = (k: number) => String(k).padStart(2, "0");
  return `${s < 0 ? "-" : ""}${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
};

export type Column = { /** What a person reads over it. */ name: string; code?: string; order?: string[]; at: (row: number) => string };

/** Columns to a table, inside the limits every file is held to. */
export function tableOf(cols: Column[], n: number, file: string, problems: string[], more: Partial<Found> = {}): Found {
  const own = cols.filter((c) => c.name || c.code),
    some = own.slice(0, READ_LIMITS.columns),
    rows: string[][] = [],
    most = Math.min(n, READ_LIMITS.rows, Math.floor(READ_LIMITS.cells / Math.max(1, some.length)));
  if (own.length > some.length)
    problems.push(`${file} has ${own.length.toLocaleString("en-GB")} columns. The first ${READ_LIMITS.columns} were read.`);
  for (let i = 0; i < most; i++) rows.push(some.map((c) => c.at(i)));
  const head = heads(some);
  return {
    head,
    rows,
    ...(n > most ? { more: n } : {}),
    ...(some.some((c) => c.order) ? { order: some.map((c) => c.order) } : {}),
    ...(some.some((c) => c.code && c.code !== c.name) ? { codes: some.map((c) => c.code) } : {}),
    ...more,
  };
}
/** The headings. Questions of one block all start with the same words, "How far do you agree: I feel ready", and only what follows tells them apart. */
function heads(cols: Column[]): string[] {
  const names = cols.map((c) => squash(c.name) || c.code || "");
  return names.map((s, i) => {
    if (s.length <= 40) return s;
    let far = 0;
    for (const [j, q] of names.entries())
      if (j !== i && q !== s && q.length > 24) {
        let k = 0;
        while (k < s.length && s[k] === q[k]) k++;
        far = Math.max(far, k);
      }
    if (far < 24) return s;
    const cut = Math.max(
        ...[": ", " - ", "? ", ". ", "\u2026 ", " \u2013 ", "... "].map((m) => {
          const at = s.lastIndexOf(m, far);
          return at < 12 ? 0 : at + m.length;
        }),
      ),
      rest = s.slice(cut).trim();
    return cut && rest.length > 1 ? rest.charAt(0).toUpperCase() + rest.slice(1) : s;
  });
}
/** A coded column in words: "Agree" for 4. Where the labels name only some of the values that are there, the numbers stay, since "1" to "7" with names at the two ends is a scale. */
export function worded(labels: Map<number, string> | undefined, values: Iterable<number>): string[] | undefined {
  if (!labels?.size) return undefined;
  let any = false;
  for (const v of values) {
    if (Number.isNaN(v)) continue;
    any = true;
    if (!labels.has(v)) return undefined;
  }
  return any ? [...new Set([...labels].sort((a, b) => a[0] - b[0]).map((q) => q[1]))] : undefined;
}
/** A scale with words at some of its steps only: the numbers are drawn, and what the words said goes into "How the data was read". */
export function endsSaid(name: string, labels: Map<number, string> | undefined, notes: string[]): void {
  const q = [...(labels ?? [])].sort((a, b) => a[0] - b[0]);
  if (q.length < 2 || q.length > 4 || notes.length > 5) return;
  notes.push(
    `"${squash(name).slice(0, 60)}" runs from ${q[0]![0]} ("${q[0]![1].slice(0, 40)}") to ${q.at(-1)![0]} ("${q.at(-1)![1].slice(0, 40)}").`,
  );
}
/** A file may hold a whole term's tables. The engine draws from a few, so the largest are read and the rest are said to be there. */
export function largest(tables: Found[], file: string, problems: string[], most = 6): Found[] {
  if (tables.length <= most) return tables;
  const size = (t: Found) => t.rows.length * t.head.length,
    keep = new Set([...tables].sort((a, b) => size(b) - size(a)).slice(0, most));
  problems.push(`${file} holds ${tables.length} tables. The ${most} largest were read.`);
  return tables.filter((t) => keep.has(t));
}
