import { book, isUnit, plainName, squash, withUnit } from "./num";
import { has, type Col, type Table } from "./table";
import type { Sentence } from "./text";

/**
 * The names a write-up gives what its files call by a code: "PUN" and "NOPUN" are with punishment and without, "M3" is
 * the mix with 50% in it, "RCA" is recycled concrete aggregate. Only words the student wrote, or another column of the
 * same file, and the code stays where neither says.
 */
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const SMALL = /^(?:a|an|the|of|to|in|on|at|for|and|or|by|with|per|from|as)$/i;
/** Words that end the walk back from a bracket: what stands before them isn't part of the name. */
const STOP =
  /^(?:a|an|the|with|using|used|was|were|is|are|be|and|or|than|then|by|from|on|in|at|to|for|of|as|had|has|have|calculated|measured|called|either|both|our|my|their|its|this|that|we|i|it|they|one|once|got|gave|given|original|new|first|second|usual|recorded|worked|out)$/i;
const prose = (all: readonly Sentence[]): string[] => all.filter((s) => s.under !== "table").map((s) => s.text);

/** "Contrast-to-noise ratio (CNR)", "RCA (recycled concrete aggregate)" or "the interquartile range, or IQR": the words whose first letters the capitals are. */
export function longFor(code: string, texts: readonly string[]): string | undefined {
  const L = code.toLowerCase().replace(/[^a-z]/g, "");
  if (L.length < 2 || L.length > 6 || !/^[A-Za-z]{2,6}s?$/.test(code)) return undefined;
  const c = `${esc(code)}s?`,
    fit = (before: string): string | undefined => {
      // Back from the bracket, a word for each letter, small words free: "contrast-to-noise ratio" is C, N, R.
      const parts = [...before.matchAll(/[A-Za-z][a-z']*/g)].map((m) => ({ w: m[0], at: m.index }));
      let k = L.length - 1,
        i = parts.length - 1;
      for (; i >= 0 && k >= 0; i--) {
        const w = parts[i]!.w.toLowerCase();
        if (w[0] === L[k]) {
          k--;
          if (k < 0) break;
        } else if (!SMALL.test(w) || i === parts.length - 1) return undefined;
      }
      if (k >= 0) return undefined;
      const s = squash(before.slice(parts[i]!.at));
      return /[.;:()]/.test(s) || s.split(" ").length > 7 ? undefined : s;
    };
  for (const t of texts)
    for (const m of t.matchAll(new RegExp(`\\(${c}(?:[,;:] [^()]{1,120})?\\)|,? or ${c}(?![\\w])`, "g"))) {
      const s = fit(t.slice(Math.max(0, m.index - 90), m.index));
      if (s) return s;
    }
  for (const t of texts)
    for (const m of t.matchAll(
      new RegExp(`(?<![\\w])${c} \\(([^()]{4,60})\\)|(?<![\\w])${c} (?:stands for|is short for|means) (?:the )?([a-z][a-z -]{3,60})`, "g"),
    )) {
      const s = squash((m[1] ?? m[2]!).split(/,|;/)[0]!),
        q = fit(s);
      if (q && q === s) return s;
    }
  return undefined;
}
/** "The original three page flow (design A)", "Site 2 (the sheltered bay)": the words beside a name that is only a letter or a number. */
export function beside(code: string, texts: readonly string[]): string | undefined {
  const c = esc(code),
    ok = (s: string): string | undefined => {
      const w = squash(s).split(" ");
      return w.length && w.length <= 5 && /[a-z]{3}/.test(s) && !/\d{3}|[=.]/.test(s) ? w.join(" ") : undefined;
    };
  for (const t of texts) {
    const m = new RegExp(`(?<![\\w])${c} \\((?:the |a |an )?([A-Za-z][^(),;=]{2,40})\\)`, "i").exec(t),
      s = m && ok(m[1]!);
    if (s) return s;
  }
  for (const t of texts) {
    const m = new RegExp(`([^(),;:.]{3,120}?)\\s*\\(${c}\\)`, "i").exec(t);
    if (!m) continue;
    const w = squash(m[1]!).split(" ");
    let i = w.length;
    while (i > 0 && !STOP.test(w[i - 1]!)) i--;
    /* "Random colour and contrast changes" is half said without its first half. */ if (i > 0 && /^(?:and|or|than)$/i.test(w[i - 1]!)) continue;
    const s = ok(w.slice(i).join(" "));
    if (s) return s;
  }
  return undefined;
}
/** How often the write-up uses each word, in small letters, and how it writes it. */
type Book = { n: Map<string, number>; as: Map<string, Map<string, number>>; texts: string[] };
const read = new WeakMap<readonly Sentence[], Book>();
export function words(all: readonly Sentence[]): Book {
  let b = read.get(all);
  if (b) return b;
  const n = new Map<string, number>(),
    as = new Map<string, Map<string, number>>(),
    texts = prose(all);
  for (const t of texts)
    for (const m of t.matchAll(/[A-Za-z]+/g)) {
      const w = m[0].toLowerCase();
      n.set(w, (n.get(w) ?? 0) + 1);
      if (/^\W*$/.test(t.slice(0, m.index))) continue;
      const l = as.get(w) ?? new Map<string, number>();
      l.set(m[0], (l.get(m[0]) ?? 0) + 1);
      as.set(w, l);
    }
  b = { n, as, texts };
  read.set(all, b);
  return b;
}
/** A sum's own shorthand is never a word cut short: "Exp" over odds ratios is no "experience". */
const MATHS = /^(?:exp|log|max|min|sin|cos|tan|sig|var|est|res|obs|cor|corr|coef|coeff|std|mod|int|dev|err|sum|avg|med|prob|stat|chi|tot)$/;
/** The one word of the write-up a cut-off stands for: "pun" is "punishment", where no other word it uses twice starts so. */
function cutFrom(code: string, B: Book): string | undefined {
  const c = code.toLowerCase();
  if (!/^[a-z]{3,7}$/.test(c) || B.n.has(c) || MATHS.test(c)) return undefined;
  const l = [...B.n].filter(([w]) => w.length >= c.length + 2 && w.startsWith(c));
  if (!l.length) return undefined;
  // "Punish", "punishment" and "punishing" are one word here; "control" and "context" are two.
  const root = l
    .map(([w]) => w)
    .sort((a, b) => a.length - b.length)[0]!
    .slice(0, Math.max(c.length + 2, 5));
  if (l.some(([w]) => !w.startsWith(root))) return undefined;
  const best = l.sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]!;
  return l.reduce((a, [, k]) => a + k, 0) > 1 && !new RegExp(`^${c}${c.at(-1)}?(?:e?s|e?d|ing|ers?|ly|y|al|ful|est|en)$`).test(best[0])
    ? best[0]
    : undefined;
}
/** What laboratories and spreadsheets cut short everywhere, taken only when the write-up has the whole word. */
const CUT: Record<string, string[]> = book({
  ctrl: ["control"],
  ctl: ["control"],
  cont: ["control"],
  trt: ["treatment", "treated"],
  trmt: ["treatment"],
  tx: ["treatment"],
  plac: ["placebo"],
  pbo: ["placebo"],
  veh: ["vehicle"],
  wt: ["wild type"],
  ko: ["knockout"],
  std: ["standard"],
  int: ["intervention"],
  grp: ["group"],
});
const NEG = /^(?:no|non|not|un|w\/?o|without)[-_ ]?(?=[A-Za-z]{3,}$)/i;
const CODED = /^(?:[A-Za-z]{1,3}[-_ .]?\d{1,3}|[A-Z]|[A-Z]{1,3}\d?[A-Z]?)$/;

/** One name for every code of a column, or nothing: half a list in words and half in codes is worse than either. */
export function forCodes(levels: readonly string[], B: Book, M: ReadonlyMap<string, string[]>): string[] | null {
  const plain = levels.map((l) => squash(l)),
    known = (l: string) => {
      const w = l
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((q) => q.length > 2);
      return w.length > 0 && w.every((q) => B.n.has(q)) && !/^[A-Z]{2,5}$/.test(l);
    };
  const all = (f: (l: string) => string | undefined): string[] | null => {
    const out = plain.map((l) => f(l));
    return out.every((q): q is string => !!q && q.length <= 34) && new Set(out.map((q) => q!.toLowerCase())).size === out.length
      ? out.map((q) => cap(q!))
      : null;
  };
  if (plain.every(known)) return null;
  // "PUN" beside "NOPUN": one thing there and not there.
  if (plain.length === 2)
    for (const [a, b] of [
      [0, 1],
      [1, 0],
    ] as const) {
      const neg = NEG.exec(plain[b]!);
      if (!neg || plain[b]!.slice(neg[0].length).toLowerCase() !== plain[a]!.toLowerCase() || (known(plain[a]!) && /^no /i.test(plain[b]!))) continue;
      const w = B.n.has(plain[a]!.toLowerCase()) ? plain[a]!.toLowerCase() : (cutFrom(plain[a]!, B) ?? longFor(plain[a]!, B.texts));
      if (w && !/(?:ed|ing)$/.test(w)) {
        const out = ["", ""];
        out[a] = `With ${w}`;
        out[b] = `Without ${w}`;
        return out;
      }
    }
  const long = (l: string) => {
    const k = l.toLowerCase();
    return CUT[k]?.find((w) => B.texts.some((t) => new RegExp(`\\b${w}`, "i").test(t))) ?? longFor(l, B.texts);
  };
  return all(
    (l) =>
      (/^[A-Za-z]{2,6}$/.test(l) || CODED.test(l)
        ? M.get(l.toLowerCase())?.find((m) => m.length <= 34 && /[a-z]{3}/i.test(m) && !/[=;]/.test(m))
        : undefined) ??
      long(l) ??
      (known(l) ? l : undefined) ??
      cutFrom(l, B) ??
      (CODED.test(l) ? beside(l, B.texts) : undefined),
  );
}
/** "Cubic" where the write-up always says CUBIC, and "PAPER" where it always says paper. */
function asWritten(l: string, B: Book): string {
  if (!/^[A-Za-z]{2,}$/.test(l) || !/^(?:[a-z]+|[A-Z]+)$/.test(l)) return l;
  const s = B.as.get(l.toLowerCase());
  if (!s) return l;
  const [w, n] = [...s].sort((a, b) => b[1] - a[1])[0]!;
  if (n < 2 || s.has(l) || w === l) return l;
  return /^[A-Z]{2,}$/.test(w) || /[a-z][A-Z]/.test(w) ? w : /^[A-Z]+$/.test(l) && l.length > 3 && /^[a-z]+$/.test(w) ? cap(w) : l;
}
/** The column that says what each code is, row by row: 0, 25, 50% beside M1, M2, M3, or the site's name beside S1. It has to hold for every row, and over more rows than there are codes. */
function partner(t: Table, c: Col): Col | undefined {
  const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => c.lv![i]! >= 0),
    k = c.levels!.length;
  if (rows.length < k * 2) return undefined;
  const near = t.cols.filter(
    (q) =>
      q !== c &&
      !q.made &&
      !q.errorOf &&
      ((q.lv && !q.num && q.levels!.every((l) => /[A-Za-z]{3}/.test(l) && !CODED.test(l))) ||
        (q.num &&
          /* A setting stands beside the name it sets, "Mix, ash %"; a number further along was measured. */ Math.abs(
            t.cols.indexOf(q) - t.cols.indexOf(c),
          ) === 1 &&
          q.type !== "date" &&
          !/\b(?:id|no|number|code|run|rep|repeat|order|batch|count|n)\b/i.test(q.name.replace(/_/g, " ")))),
  );
  return near.find((q) => {
    const say = (i: number) => (q.num ? String(q.num[i]) : String(q.lv![i])),
      of = new Map<number, string>();
    for (const i of rows) {
      if (!has(q, i)) return false;
      const v = say(i),
        was = of.get(c.lv![i]!);
      if (was !== undefined && was !== v) return false;
      of.set(c.lv![i]!, v);
    }
    return of.size === k && new Set(of.values()).size === k;
  });
}

const rewrite = (c: Col): void => {
  c.raw = c.raw.map((r, i) => (c.lv![i]! < 0 ? r : c.levels![c.lv![i]!]!));
};
/** Every column of codes gets the names the write-up or the file has for them, before anything is worked out from it. */
export function nameCodes(tables: readonly Table[], all: readonly Sentence[], M: ReadonlyMap<string, string[]>): void {
  const B = words(all);
  for (const t of tables)
    for (const c of t.cols) {
      // Ages, terms and stays that come in a few steps say what they are steps of: "7 days" and "28 days", never 7 and 28.
      const span =
        c.num &&
        c.type === "group" &&
        !c.made &&
        c.lv &&
        c.levels &&
        !c.unit &&
        c.levels.length < 7 &&
        c.levels.every((l) => /^\d+(?:\.\d+)?$/.test(l))
          ? /(?:\(|\[|_|\bin )(days?|weeks?|months?|years?|hours?|minutes?)[)\]]?$/i.exec(c.name.trim())?.[1]!.toLowerCase().replace(/s?$/, "s")
          : undefined;
      if (span) {
        c.levels = c.levels!.map((l) => `${l} ${l === "1" ? span.slice(0, -1) : span}`);
        continue;
      }
      if (c.made || !c.levels || !c.lv || c.num || c.type === "date" || c.levels.length < 2 || c.levels.length > 12) continue;
      const was = c.levels,
        q = was.every((l) => CODED.test(squash(l))) ? partner(t, c) : undefined;
      if (q) {
        const at = was.map((_, k) => c.lv!.indexOf(k));
        if (at.some((i) => i < 0)) continue;
        const name = (i: number) =>
          q.num
            ? withUnit(q.raw[i]?.trim() && /^-?[\d.]+$/.test(q.raw[i]!.trim()) ? q.raw[i]!.trim() : String(q.num[i]), q.unit)
            : q.levels![q.lv![i]!]!;
        const order = was.map((_, k) => k).sort((a, b) => (q.num ? q.num[at[a]!]! - q.num[at[b]!]! : a - b));
        c.levels = order.map((k) => name(at[k]!));
        c.lv = Int16Array.from(c.lv, (v) => (v < 0 ? v : order.indexOf(v)));
        c.say = q.say ?? plainName(q.name);
        if (q.num) c.ordered = true;
        rewrite(c);
        continue;
      }
      const to = forCodes(was, B, M) ?? was.map((l) => asWritten(l, B));
      if (new Set(to.map((l) => l.toLowerCase())).size === was.length && to.some((l, k) => l !== was[k])) {
        c.levels = to;
        rewrite(c);
      }
    }
}

/* ---------------- headings ---------------- */

/** Cut-off words everybody's spreadsheet has, that the words of a graph say in full. */
const HEAD: Record<string, string> = book({
    pred: "predicted",
    algo: "algorithm",
    algos: "algorithms",
    freq: "frequency",
    dist: "distance",
    wt: "weight",
    ht: "height",
    len: "length",
    diam: "diameter",
    thru: "throughput",
    pct: "%",
    acc: "accuracy",
    prob: "probability",
    attn: "attendance",
    appt: "appointment",
    appts: "appointments",
    govt: "government",
    dept: "department",
    hosp: "hospital",
    trt: "treatment",
    conc: "concentration",
    vel: "velocity",
    accel: "acceleration",
    resp: "response",
    freqs: "frequencies",
    hum: "humidity",
    rel: "relative",
    pop: "population",
    temp: "temperature",
    temps: "temperatures",
    dur: "duration",
  }),
  /** Short forms that stand for more than one word: "dist" is a distance or a distribution, and only the write-up knows. */ EITHER =
    /^(?:temps?|dur|dist|prob|pop|resp|rel|acc|wt|conc|hum|attn|len|diam|vel)$/;
/** A heading in words a reader knows: capitals spelled out where the write-up does, a cut-off word whole, and a short form nobody explains dropped where the rest is what the write-up calls it. */
export function headingWords(name: string, all: readonly Sentence[]): string {
  const B = words(all),
    parts = squash(name).split(" "),
    said = (w: string) => B.n.has(w.toLowerCase());
  // "How do you reach us?" is in whole words already.
  if (parts.length > 5 || /\?$/.test(name.trim())) return name;
  const out = parts.map((w, i) => {
    const c = w.replace(/[^A-Za-z]/g, ""),
      k = c.toLowerCase();
    if (!c || c !== w || isUnit(w)) return { w, ok: true };
    const caps = (/^[A-Z]{2,6}$/.test(w) && w !== name.toUpperCase()) || /^[A-Z]{2,6}$/.test(w),
      long = c.length <= 6 ? longFor(caps ? w : w.toUpperCase(), B.texts) : undefined,
      same = (s: string) => (i === 0 || /^[A-Z][a-z]/.test(w) ? cap(s) : s);
    if (long) return { w: same(long), ok: true };
    if (said(w)) return { w, ok: true };
    if (HEAD[k] && (!EITHER.test(k) || said(HEAD[k]!))) return { w: same(HEAD[k]!), ok: true };
    /* A heading's word is left when nothing says what it is short for: "burn" is no cut-off of "burned", nor "part" of "participant". */ return {
      w,
      ok: caps || k.length > 2 || SMALL.test(w) || /^[A-Z]$/.test(w),
    };
  });
  const kept = out.length > 1 && out.some((q) => q.ok && /[a-z]{4}/i.test(q.w) && said(q.w)) ? out.filter((q) => q.ok) : out,
    s = kept.map((q) => q.w).join(" ");
  return s.length <= 44 ? (/^[A-Z]/.test(name) || !/^[a-z]/.test(s) ? s : s) : name;
}
/** A heading that is only "Loss" or "Pressure" takes the noun the write-up's opening puts before it, "packet loss", where that word stands for a thing of its own elsewhere ("loses packets"). */
function ofWhat(name: string, all: readonly Sentence[]): string {
  if (!/^(?:loss|rate|level|count|error|load|flow|gain|pressure|use|growth|yield|content|cover)$/i.test(name)) return name;
  const open = all
      .slice(0, 3)
      .map((s) => s.text)
      .join(" . "),
    text = all.map((s) => s.text).join(" . "),
    m = new RegExp(`\\b([a-z]{4,}) ${name}\\b`, "i").exec(open);
  if (!m) return name;
  const w = m[1]!.toLowerCase();
  return !/(?:ing|ed|ly|ous|al|ic|est|er)$/.test(w) && new RegExp(`\\b${w}s\\b`, "i").test(text)
    ? /^[A-Z]/.test(name)
      ? cap(`${w} ${name.toLowerCase()}`)
      : `${w} ${name}`
    : name;
}
/** "Contribution tokens" is a contribution, counted in tokens: the write-up gives numbers of tokens, and speaks of the mean contribution without them. */
function inWhat(name: string, all: readonly Sentence[]): string {
  const m = /^([A-Za-z]{5,}) ([a-z]{4,}s)$/i.exec(squash(name));
  if (!m || /(?:ed|en|ing|ly|s)$/i.test(m[1]!)) return "";
  const text = all
      .filter((s) => s.under !== "table")
      .map((s) => s.text)
      .join(" "),
    a = m[1]!.toLowerCase(),
    b = m[2]!.toLowerCase();
  return (text.match(new RegExp(`\\d ${b}\\b`, "gi")) ?? []).length &&
    new RegExp(`\\b(?:mean|average|median|total) ${a}\\b(?! ${b})|\\b${a}s\\b`, "i").test(text)
    ? `${m[1]}, ${b}`
    : "";
}
/** The headings a reader is shown, wherever the file's own say less than the write-up does. */
export function nameHeadings(tables: readonly Table[], all: readonly Sentence[]): void {
  for (const t of tables) {
    const was0 = t.cols.map((c) => c.say);
    for (const c of t.cols) {
      if (c.made || c.type === "other") continue;
      const was = c.say ?? plainName(c.name),
        now = ofWhat(headingWords(was, all), all);
      if (now !== was && now) c.say = now;
      const by = c.num && c.type !== "date" && !c.unit ? inWhat(c.say ?? was, all) : "";
      if (by) c.say = by;
    }
    // Two columns never end up under one name: "Bed A" and "Bed B" stay apart.
    const shown = t.cols.map((c) => (c.say ?? plainName(c.name)).toLowerCase());
    t.cols.forEach((c, k) => {
      if (c.say !== was0[k] && shown.some((q, o) => o !== k && q === shown[k])) {
        if (was0[k] === undefined) delete c.say;
        else c.say = was0[k];
      }
    });
  }
}
