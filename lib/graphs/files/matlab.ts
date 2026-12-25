import { READ_LIMITS } from "../recipe";
import { BIG, Bytes, cell, CUT, either, inflate, largest, Refused, tableOf, type Column, type Found, type Held } from "./bytes";

/** MATLAB .mat, version 5 to 7: matrices, structs that hold columns, and vectors of one length side by side. */
type Arr = {
  name: string;
  kind: "number" | "text" | "cell" | "struct" | "object" | "none";
  rows: number;
  cols: number;
  v?: Float64Array;
  s?: string[];
  l?: Arr[];
  fields?: string[];
  yes?: boolean;
};
const NUMBERS: Record<number, [number, (v: DataView, a: number, le: boolean) => number]> = {
  1: [1, (v, a) => v.getInt8(a)],
  2: [1, (v, a) => v.getUint8(a)],
  3: [2, (v, a, e) => v.getInt16(a, e)],
  4: [2, (v, a, e) => v.getUint16(a, e)],
  5: [4, (v, a, e) => v.getInt32(a, e)],
  6: [4, (v, a, e) => v.getUint32(a, e)],
  7: [4, (v, a, e) => Number(v.getFloat32(a, e).toPrecision(7))],
  9: [8, (v, a, e) => v.getFloat64(a, e)],
  12: [8, (v, a, e) => Number(v.getBigInt64(a, e))],
  13: [8, (v, a, e) => Number(v.getBigUint64(a, e))],
  17: [2, (v, a, e) => v.getUint16(a, e)],
  18: [4, (v, a, e) => v.getUint32(a, e)],
};
const MADE = { n: 0 };

export async function readMatlab(bytes: Uint8Array, file: string): Promise<Held> {
  const top = new TextDecoder("latin1").decode(bytes.subarray(0, 19));
  if (top.startsWith("MATLAB 7.3") || String.fromCharCode(...bytes.subarray(0, 4)) === "\x89HDF")
    throw new Refused(
      "% is a version 7.3 file, which can't be opened here. In MATLAB, save it again with save('data.mat', '-v7'), or use writematrix or writetable to make a CSV.",
    );
  if (!top.startsWith("MATLAB 5"))
    throw new Refused(
      "% isn't a MATLAB file we can read. In MATLAB, save it again with save('data.mat', '-v7'), or use writematrix or writetable to make a CSV.",
    );
  const r = new Bytes(bytes, bytes[126] === 73),
    all: Arr[] = [],
    problems: string[] = [];
  let room = READ_LIMITS.unpackedBytes;
  r.at = 128;
  MADE.n = 0;
  while (r.left >= 8 && all.length < 2000) {
    const e = element(r);
    if (e.type === 15) {
      const b = await inflate(e.b, "deflate", room);
      room -= b.length;
      const q = element(new Bytes(b, r.le));
      if (q.type === 14) all.push(array(q.b, r.le, 0));
    } else if (e.type === 14) all.push(array(e.b, r.le, 0));
  }
  const tables: Found[] = [],
    loose: Arr[] = [],
    own = all.filter((a) => a.name && !a.name.startsWith("__")),
    objects = own.filter((a) => a.kind === "object");
  // Names for a matrix's columns are often kept beside it in a list of their own.
  const names = own
    .filter((a) => a.kind === "cell" && a.l!.length > 1 && a.l!.every((q) => q.kind === "text"))
    .map((a) => a.l!.map((q) => q.s!.join(" ").trim()));
  const matrix = (a: Arr, given?: string[]) => {
    const head = given?.length === a.cols ? given : names.find((n) => n.length === a.cols && n.length !== a.rows && n.every((q) => q.length < 60));
    tables.push(
      tableOf(
        Array.from({ length: a.cols }, (_, k): Column => ({ name: head?.[k] || `Column ${k + 1}`, at: (i) => value(a, k * a.rows + i) })),
        a.rows,
        file,
        problems,
        { part: a.name },
      ),
    );
  };
  for (const a of own) {
    if (a.kind === "struct") struct(a, a.name, file, problems, tables, matrix, 0);
    else if (a.kind === "number" && a.rows > 1 && a.cols > 1 && a.cols <= READ_LIMITS.columns) matrix(a);
    else if (list(a)) loose.push(a);
  }
  // Loose vectors of one length were measured together: they stand side by side under their own names.
  const lengths = new Map<number, Arr[]>();
  for (const a of loose) {
    const n = length(a);
    lengths.set(n, [...(lengths.get(n) ?? []), a]);
  }
  for (const [n, set] of lengths)
    if (n > 1 && (set.length > 1 || (set.length === 1 && set[0]!.kind === "number" && !tables.length && lengths.size === 1)))
      tables.push(
        tableOf(
          set.map(side),
          n,
          file,
          problems,
          lengths.size > 1 || tables.length
            ? {
                part: set
                  .slice(0, 3)
                  .map((a) => a.name)
                  .join(", "),
              }
            : {},
        ),
      );
  for (const o of objects.slice(0, 3))
    problems.push(
      `"${o.name}" in ${file} is a MATLAB table, date or string, which only MATLAB can open. In MATLAB, run writetable(${o.name}, "${o.name}.csv") and add that file.`,
    );
  if (!tables.length && !objects.length) problems.push(`${file} has no columns of numbers in it.`);
  return { tables: largest(tables, file, problems), problems };
}

const length = (a: Arr) => (a.kind === "text" ? a.rows : a.rows * a.cols);
/** A vector: numbers, true and false, or a list of words. */
const list = (a: Arr) =>
  (a.kind === "number" && Math.min(a.rows, a.cols) === 1 && length(a) > 1) ||
  (a.kind === "text" && a.rows > 1) ||
  (a.kind === "cell" &&
    Math.min(a.rows, a.cols) === 1 &&
    a.l!.length > 1 &&
    a.l!.every((q) => q.kind === "text" || q.kind === "none" || length(q) <= 1));
const value = (a: Arr, i: number): string =>
  a.kind === "text"
    ? (a.rows > 1 ? (a.s![i] ?? "") : a.s!.join("")).trim()
    : a.kind === "cell"
      ? a.l![i]
        ? value(a.l![i]!, 0)
        : ""
      : a.v && i < a.v.length
        ? a.yes
          ? a.v[i]
            ? "yes"
            : "no"
          : cell(a.v[i]!)
        : "";
const side = (a: Arr): Column => ({ name: a.name, at: (i) => value(a, i) });

/** A struct whose fields are columns of one length, a list of structs with one value in each field, or a struct that holds either. */
function struct(
  a: Arr,
  part: string,
  file: string,
  problems: string[],
  tables: Found[],
  matrix: (a: Arr, names?: string[]) => void,
  deep: number,
): void {
  const f = a.fields!,
    n = a.rows * a.cols,
    l = a.l!;
  if (!f.length || !n || deep > 3 || tables.length > 60) return;
  if (n > 1) {
    if (l.every((q) => q.kind === "none" || (q.kind === "text" && q.rows <= 1) || length(q) <= 1))
      tables.push(
        tableOf(
          f.map((name, k) => ({ name, at: (i) => (l[i * f.length + k] ? value(l[i * f.length + k]!, 0) : "") })),
          n,
          file,
          problems,
          { part },
        ),
      );
    return;
  }
  const cols = l.map((q, k) => ({ ...q, name: f[k]! })),
    sizes = new Map<number, number>();
  for (const c of cols) if (list(c)) sizes.set(length(c), (sizes.get(length(c)) ?? 0) + 1);
  const most = [...sizes].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0];
  if (most) {
    const set = cols.filter((c) => list(c) && length(c) === most[0]);
    if (set.length > 1 || cols.length === 1) tables.push(tableOf(set.map(side), most[0], file, problems, { part }));
  }
  // What importdata() makes: the numbers in one field and the names of their columns in another.
  const heads = cols.find((c) => /^(?:colheaders|headers?|names|varnames)$/i.test(c.name) && c.kind === "cell")?.l?.map((q) => value(q, 0));
  for (const c of cols) {
    if (c.kind === "number" && c.rows > 1 && c.cols > 1 && c.cols <= READ_LIMITS.columns) matrix({ ...c, name: `${part}.${c.name}` }, heads);
    else if (c.kind === "struct") struct(c, `${part}.${c.name}`, file, problems, tables, matrix, deep + 1);
  }
}

/** One piece: what it is, and its bytes. A small one keeps both in eight. */
function element(r: Bytes): { type: number; b: Uint8Array } {
  const first = r.u32(),
    small = first >>> 16;
  if (small) {
    if (small > 4) throw new Refused(CUT);
    const b = r.take(4);
    return { type: first & 0xffff, b: b.subarray(0, small) };
  }
  const n = r.u32(),
    b = r.take(n);
  if (first !== 15) r.at = Math.min(r.b.length, r.at + ((8 - (n % 8)) % 8));
  return { type: first, b };
}
function numbers(e: { type: number; b: Uint8Array }, le: boolean): Float64Array {
  const k = NUMBERS[e.type];
  if (!k) throw new Refused(CUT);
  const n = Math.floor(e.b.length / k[0]);
  if (n > 10_000_000) throw new Refused(BIG);
  const v = new DataView(e.b.buffer, e.b.byteOffset, e.b.byteLength),
    out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = k[1](v, i * k[0], le);
  return out;
}
function array(b: Uint8Array, le: boolean, deep: number): Arr {
  const none: Arr = { name: "", kind: "none", rows: 0, cols: 0 };
  if (!b.length) return none;
  if (deep > 12 || ++MADE.n > 1_000_000) throw new Refused(BIG);
  const r = new Bytes(b, le),
    flags = numbers(element(r), le)[0] ?? 0,
    kind = flags & 255;
  // An object of MATLAB's own, such as a table, has its name first and nothing here that can be read.
  if (kind === 17) return { ...none, kind: "object", name: either.decode(element(r).b) };
  const dims = numbers(element(r), le),
    name = either.decode(element(r).b),
    rows = dims[0] ?? 0,
    cols = [...dims.slice(1)].reduce((a, q) => a * q, 1),
    n = rows * cols,
    flat = dims.length <= 2;
  if (!(rows >= 0) || !(n >= 0)) throw new Refused(CUT);
  if (kind >= 6 && kind <= 15) {
    const v = numbers(element(r), le);
    if (v.length < n) throw new Refused(CUT);
    return { name, kind: flat ? "number" : "none", rows, cols, v, ...(flags & 0x200 ? { yes: true } : {}) };
  }
  if (kind === 4) {
    if (!n) return { name, kind: "text", rows: Math.min(rows, 1), cols, s: [""] };
    const e = element(r),
      text = e.type === 16 ? either.decode(e.b) : "",
      codes = text ? Float64Array.from(text, (c) => c.codePointAt(0)!) : numbers(e, le);
    if (rows > codes.length) throw new Refused(CUT);
    return {
      name,
      kind: "text",
      rows,
      cols,
      s: Array.from({ length: rows }, (_, i) => {
        let s = "";
        for (let k = i; k < codes.length; k += rows) s += String.fromCodePoint(Math.min(0x10ffff, Math.max(0, codes[k]!)));
        return s;
      }),
    };
  }
  if (kind === 1) {
    if (n * 8 > r.left) throw new Refused(CUT);
    return { name, kind: "cell", rows, cols, l: Array.from({ length: n }, () => array(element(r).b, le, deep + 1)) };
  }
  if (kind === 2) {
    const wide = numbers(element(r), le)[0] ?? 0,
      all = element(r).b,
      k = wide > 0 ? Math.floor(all.length / wide) : 0,
      fields = Array.from({ length: k }, (_, i) => new Bytes(all.subarray(i * wide, (i + 1) * wide), le, either).field(wide));
    if (n * k * 8 > r.left) throw new Refused(CUT);
    return { name, kind: "struct", rows, cols, fields, l: Array.from({ length: n * k }, () => array(element(r).b, le, deep + 1)) };
  }
  return { ...none, name };
}
