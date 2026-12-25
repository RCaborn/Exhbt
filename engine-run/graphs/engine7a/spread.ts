import { squash } from "./num";
import type { Cell, Copied, Place, Spread } from "./plan";
import type { Sheet, Spot } from "./stands";
import type { Table } from "./table";
import { cellNumbers } from "./written";

/**
 * How far out each copied average could be, or how widely the readings behind it lie: the ±, the SD, the SE or the limits its own
 * table writes beside it. It is read whichever way the table has it: typed after the number, in brackets behind it, in a column or a
 * row of its own, as two limits, or as the error bars of a spreadsheet's chart. All of the numbers have one of the same kind, or none
 * is kept: a mark with no line beside marks that have one would look certain.
 */
type Kind = Spread["kind"];
const plain = (t: string): string => squash(t.replace(/[_.]/g, " "));
const RELATIVE = /\b(?:r ?s ?d|c ?v|relative|coefficient|variance)\b|%\s?(?:error|sd|se)\b/i,
  SE = /\b(?:s ?e(?: ?m)?|std ?err\w*|standard err\w*)\b/i,
  SD = /\b(?:s ?d|std|std ?dev\w*|stdev\w*|standard dev\w*)s?\b|\u03c3/i,
  CI = /\b(?:c ?i|conf|conf(?:idence)? ?(?:int\w*|limits?|range|low\w*|high\w*)|margins? of error|moe)\b/i,
  PM = /\u00b1|\+\s?\/\s?[-\u2212\u2013]|\buncertaint(?:y|ies)\b|^(?:errors?|err)\b/i;
const LOW = /\b(?:lower|low|lo|lcl)\b|(?<![\d.])2[ .]?5 ?%/i,
  HIGH = /\b(?:upper|high|hi|ucl)\b|\b97[ .]?5 ?%/i,
  SMALL =
    /^(?:the|of|in|for|mean|means|m|average|averages|avg|median|value|values|one|either|side|and|to|from|a|an|95|99|90|2|97|5|limit|limits|bound|interval)$/i,
  COUNT = /^(?:n|no|count|number|sample size)\b/i;
/** What a heading or a caption says the number after an average is. */
export function kindOf(t: string): Kind | null {
  const s = plain(t);
  return RELATIVE.test(s) ? null : SE.test(s) ? "se" : SD.test(s) ? "sd" : CI.test(s) ? "ci" : PM.test(t) ? "pm" : null;
}
const strip = (t: string): string[] =>
  plain(t.replace(/[([][^)\]]*[)\]]/g, " "))
    .replace(new RegExp([RELATIVE, SE, SD, CI, PM, LOW, HIGH].map((r) => r.source).join("|"), "gi"), " ")
    .toLowerCase()
    .split(/[^\p{L}\d]+/u)
    .filter((w) => w && !SMALL.test(w));
const unitIn = (heads: string[]): string => {
  for (const h of heads) {
    const u = /[([]\s*([^()[\]]{1,8}?)\s*[)\]]\s*$/.exec(h)?.[1];
    if (u && !kindOf(u) && !/^(?:n|mean|m)$/i.test(u)) return u.toLowerCase();
  }
  return "";
};
const confOf = (all: string[]): number | undefined => {
  for (const t of all) {
    const m =
        /\b(\d{2}(?:\.\d)?)\s?%\s*(?:c\.?i\b|conf|margin|limits?|interval|range)|(?:c\.?i\.?|confidence\w*(?: \w+)?|interval)\W{0,3}(\d{2}(?:\.\d)?)\s?%/i.exec(
          t.replace(/_/g, " "),
        ),
      n = Number(m?.[1] ?? m?.[2]);
    if (n >= 50 && n < 100) return n;
  }
  return undefined;
};
/** "Means (SD in brackets)", "Mean (SD)", "values are means ± one standard error": the words that say what stands behind each number. */
const BEHIND =
  /\b(?:means?|averages?|m)\b[^.;]{0,24}?[(,\u00b1]\s*([^.;()]{1,40})|\b((?:s\.?\s?[de]\.?m?\.?|standard \w+|(?:\d\d ?% )?(?:ci|confidence \w+)s?)[^.;]{0,20}?\b(?:brackets|parenthes[ei]s))/gi;
const behind = (t: string): Kind | null => {
  for (const m of t.matchAll(BEHIND)) {
    const k = kindOf(m[1] ?? m[2]!);
    if (k) return k;
  }
  return null;
};
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)),
  amount = (raw: string, comma?: boolean): number[] => cellNumbers(raw.replace(/\u00b1/g, " "), comma).map((w) => w.v);

/** A cell's names one way across the table: over its column, or at the side of its row. */
type Lane = { v: Spot; names: string[]; next: { names: string[]; raw: string }[] };
function lanes(s: Sheet, p: Spot): Lane[] {
  const over: Lane = { v: p, names: p.heads, next: [] },
    down: Lane = { v: p, names: p.side.slice(0, 1), next: [] };
  for (let c = p.c + 1; c < s.C && c <= p.c + 12; c++) {
    const q = s.spot(p.r, c);
    if (q) over.next.push({ names: q.heads, raw: q.raw });
  }
  for (let r = p.r + 1; r < s.R && r <= p.r + 12; r++) {
    const q = s.spot(r, p.c);
    if (!q) break;
    down.next.push({ names: q.side.slice(0, 1), raw: q.raw });
  }
  return [over, down];
}
function beside(l: Lane, own: number, comma?: boolean): Spread[] {
  const mine = strip(l.names.join(" ")),
    unit = unitIn(l.names),
    out: Spread[] = [],
    lim: { lo?: number; hi?: number; conf?: number } = {};
  let clear = true;
  // South east stands beside north west, and is no standard error.
  if ([l, ...l.next].some((q) => q.names.some((t) => /^(?:NE|NW|SW)$/.test(t.trim())))) return out;
  for (const q of l.next) {
    const all = q.names.join(" | "),
      kind = q.names.map(kindOf).find(Boolean) ?? null,
      theirs = strip(q.names.join(" ")),
      n = amount(q.raw, comma),
      named = theirs.length > 0 && theirs.every((w) => mine.includes(w)) && mine.length > 0,
      u = unitIn(q.names);
    if (!kind) {
      if (!COUNT.test(plain(q.names[0] ?? ""))) clear = false;
      continue;
    }
    if (!(named || (clear && !theirs.length)) || (unit && u && u !== unit) || !n.length) continue;
    const conf = kind === "ci" ? confOf(q.names) : undefined,
      side = LOW.test(plain(all)) ? "lo" : HIGH.test(plain(all)) ? "hi" : null;
    if (kind === "ci" && side && n.length === 1) {
      lim[side] ??= n[0]!;
      lim.conf ??= conf;
    } else if (kind === "ci" && n.length === 2 && n[0]! <= own && own <= n[1]!)
      out.push({ kind, below: own - n[0]!, above: n[1]! - own, ...(conf ? { conf } : {}) });
    else if (n.length === 1 && n[0]! >= 0 && !side) out.push({ kind, below: n[0]!, above: n[0]!, ...(conf ? { conf } : {}) });
  }
  if (lim.lo !== undefined && lim.hi !== undefined && lim.lo <= own && own <= lim.hi)
    out.push({ kind: "ci", below: own - lim.lo, above: lim.hi - own, ...(lim.conf ? { conf: lim.conf } : {}) });
  return out;
}
/** Every spread a cell has, the clearest first: the limits of the average, then how its readings lie, then how sure the average is, then a ± nobody explains. */
const ORDER: Kind[] = ["ci", "sd", "se", "pm"];
function spreadsOf(s: Sheet | undefined, p: Spot | undefined, c: Cell, said: { bars: string[]; confs: number[] }): Spread[] {
  const out: Spread[] = [],
    raw = c.typed ?? p?.raw ?? "",
    over = p && s ? [...p.heads, ...p.side.slice(0, 1), ...p.titles, ...s.place] : [],
    conf = (k: Kind) => {
      const n = k === "ci" ? (confOf([...over, ...said.bars]) ?? (said.confs.length === 1 ? said.confs[0] : undefined)) : undefined;
      return n ? { conf: n } : {};
    };
  const pm = /(\d[\d,]*(?:\.\d+)?|\.\d+)[^\d]*?(?:\u00b1|\+\s?\/?\s?[-\u2212\u2013])\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(%?)/.exec(raw),
    held = /^[^()[\]]*?(\d[\d,]*(?:\.\d+)?|\.\d+)[^()[\]\d]*[([]\s*([^()[\]]+)\s*[)\]]\s*$/.exec(raw),
    num = (t: string) => Number(t.replace(/,/g, ""));
  // The number itself, or it in other thousands: 0.45 for 450. Otherwise the cell was copied for another of its numbers.
  const scale = (n: number) => {
    const f = n && c.v ? Math.abs(c.v) / n : 1;
    return Math.abs(Math.log10(f) - Math.round(Math.log10(f))) < 1e-9 ? f : NaN;
  };
  if (/\d:\d/.test(raw)) return out;
  if (pm && !(pm[3] && !/%/.test(pm[0].slice(0, -1)) && !/%/.test(over.join(" ")))) {
    const k =
        over.map((t) => behind(t) ?? kindOf(t)).find((q) => q && q !== "pm") ??
        said.bars.map((t) => behind(t) ?? kindOf(t)).find((q) => q && q !== "pm") ??
        "pm",
      f = scale(num(pm[1]!));
    out.push({ kind: k, below: num(pm[2]!) * f, above: num(pm[2]!) * f, ...conf(k) });
  } else if (held) {
    const k = p?.heads.map(kindOf).find(Boolean) ?? over.map(behind).find(Boolean),
      n = amount(held[2]!, s?.g.comma),
      f = scale(num(held[1]!));
    if (k && n.length === 1 && n[0]! >= 0 && !/[a-z%]/i.test(held[2]!)) out.push({ kind: k, below: n[0]! * f, above: n[0]! * f, ...conf(k) });
    else if (k === "ci" && n.length === 2 && n[0]! * f <= c.v && c.v <= n[1]! * f)
      out.push({ kind: k, below: c.v - n[0]! * f, above: n[1]! * f - c.v, ...conf(k) });
  }
  if (s && p && p.w[0] && near(Math.abs(p.w[0].v), Math.abs(c.v)))
    for (const l of lanes(s, p)) out.push(...beside(l, c.v, s.g.comma).map((q) => (q.kind === "ci" && !q.conf ? { ...q, ...conf("ci") } : q)));
  return out.filter((q) => q.below >= 0 && q.above >= 0);
}
const same = (g: Sheet["g"], p: Place) => g.from.file === p.file && (g.from.part ?? "") === (p.part ?? "");
/** The error bars of a spreadsheet's own chart: a column of the material that says which column it is on. */
function bars(tables: Table[], c: Cell, name: string, kind: Kind, conf?: number): Spread[] {
  return tables.flatMap((t) =>
    t.cols.flatMap((e) => {
      const y = e.errorOf ? t.cols.find((q) => q.name === e.errorOf) : undefined;
      if (!y?.num) return [];
      const at = Array.from({ length: t.n }, (_, i) => i).filter((i) => near(y.num![i]!, c.v)),
        own = at.filter((i) => t.cols.some((q) => q !== y && q !== e && q.raw[i]?.trim().toLowerCase() === name.toLowerCase())),
        i = own.length === 1 ? own[0]! : at.length === 1 ? at[0]! : -1,
        v = i < 0 ? NaN : Number((e.raw[i] ?? "").replace(/,/g, ""));
      return e.raw[i]?.trim() && v >= 0 ? [{ kind, below: v, above: v, ...(conf ? { conf } : {}) }] : [];
    }),
  );
}
/** Puts each copied number's spread with it, where every one of them has one of the same kind. */
export function spreadThere(sheets: readonly Sheet[], p: Copied, text: string, tables: Table[] = []): void {
  if (!["dots", "lines", "pairs", "sides"].includes(p.kind)) return;
  const cells = p.rows.flatMap((r) => r.cells.flatMap((c, j) => (c ? [{ c, r: r.name, a: p.across[j]?.name ?? "" }] : [])));
  if (cells.length < 2) return;
  // A note under the numbers on their own sheet, "mean \u00b1 SD of five candles", says it as well as the write-up does, and comes first.
  const notes = sheets
      .filter((x) => cells.some(({ c }) => c.place && same(x.g, c.place)))
      .flatMap((x) =>
        x.g.cells
          .map((r) => r.filter((t) => t.trim()))
          .filter((r) => r.length === 1)
          .map((r) => r[0]!),
      ),
    lines = [...notes, ...text.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/)],
    said = {
      confs: [...new Set(lines.flatMap((t) => confOf([t]) ?? []))],
      bars: lines.filter((t) => /\u00b1|\+\/-|plus or minus|error bars?|whiskers?/i.test(t)),
    },
    told = said.bars.map((t) => behind(t) ?? kindOf(t)).find((k) => k && k !== "pm") ?? "pm";
  const found = cells.map(({ c, r, a }) => {
    let s: Sheet | undefined, q: Spot | undefined;
    if (c.place?.row)
      for (const x of sheets) {
        if (!same(x.g, c.place)) continue;
        const at = x.g.at.indexOf(c.place.row),
          o = at < 0 ? undefined : x.spot(at, c.place.col! - 1);
        if (o?.w.some((w) => near(Math.abs(w.v), Math.abs(c.v)))) {
          s = x;
          q = o;
          break;
        }
      }
    const l = spreadsOf(s, q, c, said);
    return l.length ? l : bars(tables, c, p.kind === "dots" ? r : a, told, told === "ci" ? confOf(said.bars) : undefined);
  });
  const kind = [...(told !== "pm" && said.bars.length ? [told] : []), ...ORDER].find((k) => found.every((l) => l.some((q) => q.kind === k)));
  if (!kind) return;
  const got = found.map((l) => l.find((q) => q.kind === kind)!);
  if (!got.some((q) => q.below > 0 || q.above > 0) || new Set(got.map((q) => q.conf ?? 0)).size > 1) return;
  cells.forEach(({ c }, i) => {
    c.out = got[i]!;
  });
}
