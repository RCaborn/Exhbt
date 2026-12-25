import { READ_LIMITS } from "../recipe";
import { Bytes, cell, CUT, either, endsSaid, moment, Refused, tableOf, worded, type Column, type Held, type Letters } from "./bytes";

/** Stata .dta, the older plain layout (113 to 115, Stata 8 to 12) and the tagged one (117 to 119, Stata 13 on). */
type Kind = { size: number; text?: boolean; long?: boolean; read?: (v: DataView, a: number, le: boolean) => number };
const whole = (size: number, most: number, get: (v: DataView, a: number, le: boolean) => number): Kind => ({
  size,
  read: (v, a, le) => {
    const n = get(v, a, le);
    return n > most ? NaN : n;
  },
});
// Values past these are Stata's own marks for "missing", from . to .z
const BYTE = whole(1, 100, (v, a) => v.getInt8(a)),
  INT = whole(2, 32_740, (v, a, le) => v.getInt16(a, le)),
  LONG = whole(4, 2_147_483_620, (v, a, le) => v.getInt32(a, le)),
  FLOAT = whole(4, 1.7014e38, (v, a, le) => Number(v.getFloat32(a, le).toPrecision(7))),
  DOUBLE = whole(8, 8.9884e307, (v, a, le) => v.getFloat64(a, le));

export function readStata(bytes: Uint8Array, file: string): Held {
  const tagged = new TextDecoder("latin1").decode(bytes.subarray(0, 11)) === "<stata_dta>",
    r = new Bytes(bytes);
  let version = bytes[0] ?? 0;
  if (tagged) {
    r.at = 28;
    version = Number(r.text(3));
  }
  if (![113, 114, 115, 117, 118, 119].includes(version))
    throw new Refused("% isn't a Stata file we can read. In Stata, save it again, or run export delimited to make a CSV.");
  r.at = 0;
  const modern = version >= 118,
    dec: Letters = modern ? new TextDecoder("utf-8") : either,
    name = modern ? 129 : 33,
    label = modern ? 321 : 81;
  let k: number,
    n: number,
    map: number[] = [];
  /** Steps over a tag, which has to be there. */
  const tag = (t: string) => {
    if (r.text(t.length + 2) !== `<${t}>`) throw new Refused(CUT);
  };
  if (tagged) {
    r.at = 11;
    tag("header");
    tag("release");
    r.step(3);
    tag("/release");
    tag("byteorder");
    r.le = r.text(3) === "LSF";
    tag("/byteorder");
    tag("K");
    k = version === 119 ? r.u32() : r.u16();
    tag("/K");
    tag("N");
    n = modern ? r.u64() : r.u32();
    tag("/N");
    tag("label");
    r.step(modern ? r.u16() : r.u8());
    tag("/label");
    tag("timestamp");
    r.step(r.u8());
    tag("/timestamp");
    tag("/header");
    tag("map");
    map = Array.from({ length: 14 }, () => r.u64());
  } else {
    r.at = 1;
    r.le = r.u8() !== 1;
    r.step(2);
    k = r.u16();
    n = r.i32();
    r.step(81 + 18);
  }
  if (k * (name * 2 + label) > r.left) throw new Refused(CUT);
  if (!k) throw new Refused("% has no columns in it.");
  const at = (i: number, t: string) => {
    if (tagged) {
      r.go(map[i]!);
      tag(t);
    }
  };
  at(2, "variable_types");
  const types = Array.from({ length: k }, () => kindOf(tagged ? r.u16() : r.u8(), tagged));
  at(3, "varnames");
  const names = Array.from({ length: k }, () => r.field(name, dec));
  if (!tagged) r.step(2 * (k + 1));
  const wide = version === 113 ? 12 : modern ? 57 : 49;
  at(5, "formats");
  const forms = Array.from({ length: k }, () => r.field(wide, dec));
  at(6, "value_label_names");
  const sets = Array.from({ length: k }, () => r.field(name, dec));
  at(7, "variable_labels");
  const labels = Array.from({ length: k }, () => r.field(label, dec));
  if (!tagged)
    for (;;) {
      const t = r.u8(),
        len = r.u32();
      if (!t && !len) break;
      r.step(len);
    }
  at(9, "data");
  const size = types.reduce((a, t) => a + t.size, 0),
    start = r.at;
  if (!(n >= 0) || n * size > r.left) throw new Refused(CUT);
  r.step(n * size);
  // Long text is kept apart from the rows, each piece under two numbers the row gives.
  const longs = new Map<string, string>();
  if (tagged && types.some((t) => t.long)) {
    at(10, "strls");
    while (r.left > 20 && longs.size < READ_LIMITS.rows && r.b[r.at] === 71) {
      r.step(3);
      const v = r.u32(),
        o = modern ? r.u64() : r.u32(),
        t = r.u8(),
        len = r.u32(),
        b = r.take(len);
      longs.set(`${v}|${o}`, t === 130 ? dec.decode(b.subarray(0, Math.max(0, len - 1))) : "");
    }
  }
  const words = new Map<string, Map<number, string>>();
  if (tagged) at(11, "value_labels");
  while (r.left > (tagged ? 25 : 8)) {
    if (tagged && r.text(5) !== "<lbl>") break;
    const len = r.u32(),
      set = r.field(name, dec);
    r.step(3);
    const from = r.at,
      m = r.u32(),
      txt = r.u32();
    if (m * 8 + txt + 8 > len || m * 8 + txt > r.left) throw new Refused(CUT);
    const off = Array.from({ length: m }, () => r.u32()),
      val = Array.from({ length: m }, () => r.i32()),
      text = new Bytes(r.take(txt), r.le, dec);
    words.set(
      set,
      new Map(
        val.map((v, i) => {
          text.go(off[i]!);
          return [v, text.field(text.left).trim()];
        }),
      ),
    );
    r.go(from + len);
    if (tagged) tag("/lbl");
  }
  const rows = Math.min(n, READ_LIMITS.rows),
    v = r.v,
    notes: string[] = [];
  let a = start;
  const cols = types.map((t, c): Column => {
    const here = a,
      base = { name: labels[c] || names[c]!, code: names[c]! };
    a += t.size;
    const spot = (i: number) => here + i * size;
    if (t.text)
      return {
        ...base,
        at: (i) => {
          const s = bytes.subarray(spot(i), spot(i) + t.size),
            z = s.indexOf(0);
          return dec.decode(z < 0 ? s : s.subarray(0, z)).trim();
        },
      };
    if (t.long)
      return {
        ...base,
        at: (i) => {
          const p = new Bytes(bytes.subarray(spot(i), spot(i) + 8), r.le),
            lead = version === 117 ? 4 : version === 118 ? 2 : 3;
          let x = 0,
            o = 0;
          for (let q = 0; q < 8; q++) {
            const b = p.u8(),
              first = q < lead,
              place = r.le ? (first ? q : q - lead) : first ? lead - 1 - q : 7 - q;
            if (first) x += b * 256 ** place;
            else o += b * 256 ** place;
          }
          return (longs.get(`${x}|${o}`) ?? "").trim();
        },
      };
    const get = (i: number) => t.read!(v, spot(i), r.le),
      set = words.get(sets[c]!),
      f = /^%-?\d*(?:\.\d+)?t?([cCdwmqhy])/.exec(forms[c]!),
      date = f && /^%-?(?:t|d)/.test(forms[c]!) ? f[1]! : "";
    const order = worded(
      set,
      (function* () {
        for (let i = 0; i < rows; i++) yield get(i);
      })(),
    );
    if (!order) endsSaid(base.name, set, notes);
    return {
      ...base,
      ...(order ? { order } : {}),
      at: (i) => {
        const x = get(i);
        return Number.isNaN(x) ? "" : order ? set!.get(x)! : date ? day(x, date) : cell(x);
      },
    };
  });
  const problems: string[] = [],
    t = tableOf(cols, n, file, problems, notes.length ? { notes } : {});
  return { tables: [t], problems };
}

function kindOf(t: number, tagged: boolean): Kind {
  if (tagged) {
    if (t === 32_768) return { size: 8, long: true };
    if (t >= 1 && t <= 2045) return { size: t, text: true };
  } else if (t >= 1 && t <= 244) return { size: t, text: true };
  const k = tagged ? [DOUBLE, FLOAT, LONG, INT, BYTE][t - 65_526] : [BYTE, INT, LONG, FLOAT, DOUBLE][t - 251];
  if (!k) throw new Refused(CUT);
  return k;
}
/** Stata counts days, weeks, months and quarters from 1960. */
function day(x: number, unit: string): string {
  if (unit === "y") return String(x);
  const month = (m: number) => moment(Date.UTC(1960, 0, 1) + (Date.UTC(1960 + Math.floor(m / 12), ((m % 12) + 12) % 12, 1) - Date.UTC(1960, 0, 1)));
  return unit === "c" || unit === "C"
    ? moment(Date.UTC(1960, 0, 1) + x)
    : unit === "d"
      ? moment(Date.UTC(1960, 0, 1) + x * 864e5)
      : unit === "w"
        ? moment(Date.UTC(1960 + Math.floor(x / 52), 0, 1 + (((x % 52) + 52) % 52) * 7))
        : month(unit === "m" ? x : unit === "q" ? x * 3 : x * 6);
}
