/**
 * A cell of a sheet as the sheet shows it. The file holds 0.7 and a format, and the person sees "70%";
 * it holds 45931 and they see "Oct-25". What the model is sent, and what a copied number is checked
 * against, is what the person sees. A format we can't follow prints the number plain.
 */
const BUILT: Record<number, string> = {
  1: "0",
  2: "0.00",
  3: "#,##0",
  4: "#,##0.00",
  5: "£#,##0;-£#,##0",
  6: "£#,##0;-£#,##0",
  7: "£#,##0.00;-£#,##0.00",
  8: "£#,##0.00;-£#,##0.00",
  9: "0%",
  10: "0.00%",
  11: "0.00E+00",
  14: "dd/mm/yyyy",
  15: "d-mmm-yy",
  16: "d-mmm",
  17: "mmm-yy",
  18: "h:mm AM/PM",
  19: "h:mm:ss AM/PM",
  20: "hh:mm",
  21: "hh:mm:ss",
  22: "dd/mm/yyyy hh:mm",
  37: "#,##0;(#,##0)",
  38: "#,##0;(#,##0)",
  39: "#,##0.00;(#,##0.00)",
  40: "#,##0.00;(#,##0.00)",
  41: "#,##0;-#,##0",
  42: "£#,##0;-£#,##0",
  43: "#,##0.00;-#,##0.00",
  44: "£#,##0.00;-£#,##0.00",
  45: "mm:ss",
  46: "h:mm:ss",
  47: "mm:ss.0",
};
export const formatOf = (id: number, custom: Map<number, string>): string => custom.get(id) ?? BUILT[id] ?? "";

/** The number with no format: at most six places, and none of the noise a sum leaves behind. */
export const general = (n: number): string => String(Number(Math.abs(n) >= 1e-4 || n === 0 ? n.toFixed(6) : n.toPrecision(4)));

/** The words and marks of one part of a format, with a place kept for the number. */
function pieces(part: string): { before: string; digits: string; after: string } | null {
  const s = part
    .replace(/\[\$([^\]-]*)(?:-[^\]]*)?\]/g, (_, c: string) => (c ? `"${c}"` : ""))
    .replace(/\[[^\]]*\]/g, "")
    .replace(/_./g, "")
    .replace(/\*./g, "");
  let before = "",
    digits = "",
    after = "",
    i = 0;
  const put = (t: string) => {
    if (digits) after += t;
    else before += t;
  };
  while (i < s.length) {
    const c = s[i]!;
    if (c === '"') {
      const e = s.indexOf('"', i + 1);
      put(s.slice(i + 1, e < 0 ? undefined : e));
      i = e < 0 ? s.length : e + 1;
      continue;
    }
    if (c === "\\") {
      put(s[i + 1] ?? "");
      i += 2;
      continue;
    }
    if (/[0#?.,]/.test(c) && !after) {
      digits += c;
      i++;
      continue;
    }
    if (/[0#?E/@]/.test(c)) return null; // fractions, powers of ten and text
    put(c);
    i++;
  }
  return { before, digits, after };
}
export function numberShown(n: number, code: string): string {
  if (!code || /^general$/i.test(code)) return general(n);
  const parts = split(code),
    own = n < 0 && parts.length > 1 ? parts[1]! : n === 0 && parts.length > 2 ? parts[2]! : parts[0]!,
    p = pieces(own);
  if (!p) return general(n);
  if (!p.digits) return `${p.before}${p.after}`.trim() || general(n);
  const pc = `${p.before}${p.after}`.includes("%"),
    scale = /,+$/.exec(p.digits)?.[0].length ?? 0,
    body = p.digits.replace(/,+$/, ""),
    dot = body.indexOf("."),
    dp = dot < 0 ? 0 : body.length - dot - 1,
    must = dot < 0 ? 0 : (body.slice(dot + 1).match(/0/g) ?? []).length;
  const v = (Math.abs(n) * (pc ? 100 : 1)) / 1000 ** scale;
  let t = Number(v.toPrecision(14)).toFixed(dp);
  if (dp > must) t = t.replace(new RegExp(`0{1,${dp - must}}$`), "").replace(/\.$/, "");
  if ((dot < 0 ? body : body.slice(0, dot)).includes(",")) t = t.replace(/^\d+/, (d) => d.replace(/\B(?=(\d{3})+$)/g, ","));
  const wide = (dot < 0 ? body : body.slice(0, dot)).replace(/[^0]/g, "").length;
  if (wide > 1) t = t.replace(/^\d+/, (d) => d.padStart(wide, "0"));
  const minus = n < 0 && parts.length < 2 && Number(t.replace(/,/g, "")) !== 0 ? "-" : "";
  return `${minus}${p.before}${t}${p.after}`.replace(/\s+/g, " ").trim();
}
/** A format's parts, for numbers above zero, below it, and zero. A semicolon in quotes is a word. */
function split(code: string): string[] {
  const out = [""];
  let q = false;
  for (let i = 0; i < code.length; i++) {
    const c = code[i]!;
    if (c === '"') q = !q;
    if (c === "\\" && !q) {
      out[out.length - 1] += c + (code[++i] ?? "");
      continue;
    }
    if (c === ";" && !q) out.push("");
    else out[out.length - 1] += c;
  }
  return out;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** A date or a time under its format. `iso` is what read.ts makes of the cell: "2025-01-06" or "2025-01-06T09:30:00". */
export function dayShown(iso: string, code: string): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d)(\.\d+)?)?)?/.exec(iso);
  if (!m) return iso;
  // "mm:ss.0" shows tenths. A format with whole seconds rounds to them, and one without any leaves them out.
  const tenths = /s\.(0+)/i.exec(split(code)[0]!)?.[1]?.length ?? 0,
    part = Number(m[7] ?? 0),
    step = 10 ** -tenths,
    near = part && /s/i.test(split(code)[0]!) ? Math.round(Number((part / step).toFixed(6))) * step : part,
    on =
      near >= 1
        ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0) + 1))
        : null,
    tail = tenths ? (near >= 1 ? 0 : near).toFixed(tenths).slice(1) : "";
  const [y, mo, d, h, mi, s] = (
      on
        ? [on.getUTCFullYear(), on.getUTCMonth() + 1, on.getUTCDate(), on.getUTCHours(), on.getUTCMinutes(), on.getUTCSeconds()]
        : [m[1], m[2], m[3], m[4] ?? "0", m[5] ?? "0", m[6] ?? "0"].map(Number)
    ) as [number, number, number, number, number, number],
    day = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const two = (n: number) => String(n).padStart(2, "0"),
    plain = `${two(d)}/${two(mo)}/${y}${h || mi ? ` ${two(h)}:${two(mi)}` : ""}`;
  const c = split(code)[0]!
    .replace(/(s)\.0+/gi, "$1")
    .replace(/\[\$[^\]]*\]/g, "")
    .replace(/_./g, "")
    .replace(/\*./g, "");
  if (!/[dmyhs]/i.test(c)) return plain;
  const half = /am\/pm|a\/p/i.test(c);
  let out = "",
    clock = false;
  for (const t of c.match(/"[^"]*"|\\.|\[h+\]|am\/pm|a\/p|y+|m+|d+|h+|s+|[^ymdhsa"\\[]+|./gi) ?? []) {
    const l = t.toLowerCase();
    if (t[0] === '"') out += t.slice(1, -1);
    else if (t[0] === "\\") out += t[1] ?? "";
    else if (l === "am/pm" || l === "a/p") out += h < 12 ? "AM" : "PM";
    else if (/^\[?h/.test(l)) {
      /* "[h]" counts on past a day. */ const hh =
        l[0] === "[" ? h + 24 * Math.max(0, Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(1899, 11, 30)) / 864e5)) : half ? h % 12 || 12 : h;
      out += l.length > 1 ? two(hh) : hh;
      clock = true;
    } else if (l[0] === "s") {
      out += `${l.length > 1 ? two(s) : s}${tail}`;
      clock = false;
    } else if (l[0] === "y") out += l.length > 2 ? y : two(y % 100);
    else if (l[0] === "d") out += l.length > 3 ? DAYS[day] : l.length > 2 ? DAYS[day]!.slice(0, 3) : l.length > 1 ? two(d) : d;
    else if (l[0] === "m") {
      if (clock || /^m{1,2}[^ymdh]*s/i.test(c.slice(c.toLowerCase().indexOf(l)))) {
        out += l.length > 1 ? two(mi) : mi;
        clock = false;
      } else out += l.length > 3 ? MONTHS[mo - 1] : l.length > 2 ? MONTHS[mo - 1]!.slice(0, 3) : l.length > 1 ? two(mo) : mo;
    } else out += t;
  }
  return out.trim() || plain;
}
