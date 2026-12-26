import { cap, has, headed, kept, namer, numbers, squash } from "./kit";
import type { Col } from "../table";
import type { Material, Table } from "./types";

/**
 * Finds estimates and the range each could be in, however the table writes them: two columns of limits, a range typed as words, all three numbers in one
 * cell, a plus or minus, or a model's standard errors. `ranges.ts` draws what comes out of here.
 */
export type Row = {
  name: string;
  v: number;
  lo: number;
  hi: number;
  /** How many people or things the row stands on. */ n?: number;
  p?: string;
  /** The row for all the others together. */ all?: true;
};
export type Found = {
  rows: Row[];
  /** The columns it was read from, by the part each plays. */
  parts: Record<string, string>;
  /** Decimals the numbers are kept to. */
  dp: number;
  unit?: string;
  /** What the estimates are called where they stand. */
  heading: string;
  /** The numbers are times as many, and of what: "odds", "risk", "rate". */
  ratio: boolean;
  of: Of;
  /** Where no difference is. */
  line: number | null;
  /** The 95 of a 95% range. */
  sure?: number;
  /** How many the whole model stands on, from the words over it. */
  n?: number;
  /** What the rows are set against, and the rows that have no range. */
  base: string[];
  gone: string[];
  /** The model's own row, which is no effect. */ start?: string;
  /** How the ranges were come by, where the table doesn't hold them as drawn. */
  worked: string[];
};
export type Of = "odds" | "risk" | "rate" | "chance";

/** A p value as it can be printed. Chance is never nought: a program that writes .000 has run out of decimals, and means less than the last of them. */
export function chance(raw: string, all: readonly string[] = []): string {
  const t = squash(raw);
  if (!/^[-<]?\s*0*(?:\.0*)?$/.test(t) || !/0/.test(t)) return t;
  const dp = Math.max(3, ...[t, ...all].map((q) => /^\D*0?\.(\d+)\s*$/.exec(q)?.[1]!.length ?? 0));
  return `under ${(10 ** -Math.min(dp, 6)).toFixed(Math.min(dp, 6))}`;
}
const RATIO = /\b(?:odds|hazards?|risk|rate|prevalence|incidence)[\s_-]*ratios?\b|\bexp\s*\(\s*(?:b|beta|coef|est\w*)\s*\)|\btimes as\b/i,
  SHORT = /(?:^|[^A-Za-z])a?(?:OR|HR|RR|IRR|PR|SHR)(?![A-Za-z])/;
const LOW =
    /\b(?:low(?:er)?|lcl|lci|cil|min(?:imum)?|from|2\.5\s?%)\b|(?:^|[\s_])(?:lo|ll|lb)$|^\[\s*(?:9\d(?:\.\d+)?\s?%\s*(?:c\.?i\.?|conf\w*|cred\w*)|0\.0\d+)/i,
  HIGH = /\b(?:up(?:per)?|high(?:er)?|ucl|uci|ciu|max(?:imum)?|to|97\.5\s?%)\b|(?:^|[\s_])(?:hi|ul|ub)$|^(?:interval|0\.9\d+)\s*\]$/i;
/** Words that make a pair of limits the range an estimate could be in. The lowest and highest temperature of a month are readings. */
const SURE = /\b(?:c\.?i\.?|conf\w*|credible|cri|interval|hdi|9\d(?:\.\d+)?\s?%?|0?\.9\d*|0\.0(?:25|5))(?![a-z\d])/i,
  READINGS = /\b(?:range|iqr|quartiles?|q[13]|min(?:imum)?|max(?:imum)?|sd|s\.d\.|deviation)\b/i;
const EFFECT =
    /\b(?:differences?|change[ds]?|effects?|coef\w*|slopes?|gains?|b|betas?|\u03b2|contrast|against|versus|vs\.?|compared|added|s?w?md|hedges'? ?g|cohen'?s? ?d)\b/i,
  MODEL =
    /^(?:t|z|wald|statistic|test|[tz][\s_-]?(?:stat\w*|val\w*|score)|wald.*|p|sig\.?|p[\s._-]?val\w*|pr\s?\(.*|p\s*>?\s*\|?[tz]\|?|p\s\|?[tz]\|?)$/i,
  SIG = /^(?:p|sig\.?|p[\s._-]?val\w*|pr\s?\(.*|p\s*>?\s*\|[tz]\|)$/i;
const START = /^\(?\s*(?:intercept|_?const?(?:ant)?|const)\s*\)?$/i,
  NONE = /^(?:sigma|scale|dispersion|observations|n|r2|r-?squared|adj.*|aic|bic|log.?lik.*|threshold.*|\/?cut\d*|lnsigma|theta|alpha)$/i,
  REF = /^(?:\(?(?:ref(?:erence)?|base(?:line)?|comparison)\.?\)?|[-\u2013\u2014]|1(?:\.0+)?|0(?:\.0+)?)$/i;
const COUNT =
    /^(?:n|no\.?|number|sample(?: size)?|(?:number of |no\. of )?(?:patients|participants|people|subjects|children|adults|students|pupils|animals|plots|cases)|total n|n total)$/i,
  WEIGHT = /\bweight/i;
const N = "[-\u2212\u2013]?\\s?[\u00a3$\u20ac]?(?:\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)\\s?(?:%|\u00d7)?",
  TO = "\\s*(?:to|,|;|\\||/|-|\u2013|\\u2014|\u2212|\u2026|\\.\\.+)\\s*";
const PAIR = new RegExp(`^[[(]?\\s*(?:9\\d%? ?(?:CI|CrI)?:?\\s+)?(${N})${TO}(${N})\\s*[\\])]?$`, "i"),
  TRIO = new RegExp(`^(${N})\\*{0,3}\\s*[[(]\\s*(?:9\\d%? ?(?:CI|CrI)?:?,?\\s*)?(${N})${TO}(${N})\\s*[\\])]\\*{0,3}$`, "i"),
  GIVE = new RegExp(`^(${N})\\s*(?:\u00b1|\\+/-|\\+-)\\s*(${N})$`, "i");
export const numberOf = (t: string): number => {
  const m = /([-\u2212\u2013])?\s?[\u00a3$\u20ac]?((?:\d[\d,]*)?(?:\.\d+)?)/.exec(t.trim());
  return m?.[2] ? Number(m[2].replace(/,/g, "")) * (m[1] ? -1 : 1) : NaN;
};
const dpIn = (t: string): number => /\.(\d+)/.exec(t)?.[1]?.length ?? 0;

/** A row's name as people read it: "long_runs" and "Breakfast(1)" and "C(year)[T.2]" are what software calls them. */
/** "Random-effects summary", "Pooled (RE)" and "Meta-analysis" are a review's answer for all its studies together. "Overall comfort" is one more thing that was measured. */
const POOL =
    /^(?:the|all|both|of|together|overall|pooled|combined|summary|total|meta|analysis|analytic|random|fixed|common|effects?|model|estimates?|results?|weighted|average|mean|re|fe|dl|reml|iv|inverse|variance|studies|trials|papers|cohorts?|sites|cent(?:re|er)s)$/i,
  POOLED = /\b(?:overall|pooled|combined|summary|total|meta|together|all|random[\s-]effects?|fixed[\s-]effects?)\b/i;
export const pooledName = (s: string): boolean =>
  POOLED.test(s) &&
  s
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .every((w) => POOL.test(w));
export const tidy = (s: string): string => {
  const t = squash(
    s
      .replace(/^(?:C|factor|as\.factor)\((\w+)\)\[?T?\.?([^\]]*)\]?$/i, "$1 $2")
      .replace(/\[T\.([^\]]*)\]$/, " $1")
      .replace(/\(1\)$/, "")
      .replace(/([a-z\d])_+(?=[a-z\d])/gi, "$1 ")
      .replace(/^_+|_+$/g, ""),
  );
  return cap(t || s);
};
/** What a table's estimates are called, with the interval taken off: "Risk ratio (95% CI)" is "Risk ratio". */
const calledIn = (h: string): string =>
  squash(
    h
      .replace(/[[(,]?\s*\b(?:9\d(?:\.\d+)?\s?%\s*)?(?:c\.?i\.?|cri|conf\w*(?: int\w*)?|credible int\w*)\b\.?\s*[\])]?/i, "")
      .replace(/[(,;[]\s*$/, ""),
  ) || h;

/** The names of the rows: one column whose words are all different, or two that are so together. */
function namesIn(t: Table): { cols: Col[]; at: (i: number) => string } | null {
  const one = namer(t);
  if (one) return { cols: [one], at: (i) => one.raw[i] ?? "" };
  const words = t.cols.filter((c) => !c.made && (c.type === "label" || (c.type === "group" && !c.num))).slice(0, 3),
    years = t.cols.filter((c) => !c.made && /^(?:year|published|date)$/i.test(c.name) && c.raw.every((r) => /^(?:19|20)\d\d$|^$/.test(r)));
  for (const a of words)
    for (const b of [...years, ...words]) {
      if (a === b) continue;
      const at = (i: number) => (a.raw[i] && b.raw[i] ? `${a.raw[i]}${years.includes(b) ? "" : ","} ${b.raw[i]}` : ""),
        all = kept(t).map(at);
      if (all.length > 1 && all.every(Boolean) && new Set(all.map((q) => q.toLowerCase())).size === all.length) return { cols: [a, b], at };
    }
  return null;
}

type Got = { v: number; lo: number; hi: number } | null;
type Way = {
  at: (i: number) => Got;
  sum: (r: string[]) => Got;
  est: Col;
  parts: Record<string, string>;
  heads: string;
  dp: number;
  worked: string[];
  /** The estimates are logs, and were turned back. */ log?: boolean;
  model?: boolean;
};
/** Student's t at 97.5%, for a model that says how many it stands on. */
export function t975(df: number): number {
  if (df <= 1) return 12.706;
  if (df <= 2) return 4.303;
  if (df <= 3) return 3.182;
  const z = 1.959964;
  return (
    z +
    (z ** 3 + z) / (4 * df) +
    (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) +
    (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3)
  );
}

function waysIn(t: Table, m: Pick<Material, "text">, n: number | undefined): Way[] {
  const cs = numbers(t),
    over = `${t.caption ?? ""} ${(t.over ?? []).join(" ")}`,
    out: Way[] = [],
    ix = (c: Col) => t.cols.indexOf(c),
    num = (c: Col, i: number) => (has(c, i) ? c.num![i]! : NaN),
    whole = (v: number, lo: number, hi: number): Got =>
      [v, lo, hi].every(Number.isFinite) && lo <= v + 1e-9 && v <= hi + 1e-9 && hi > lo ? { v, lo, hi } : null,
    cell = (r: string[], c: Col) => numberOf(r[ix(c)] ?? "");
  const model = cs.some((c) => MODEL.test(c.name.trim())) || t.cols.some((c) => c.type === "label" && SIG.test(c.name.trim())),
    dpOf = (...c: Col[]) => Math.min(4, Math.max(...c.map((q) => q.dp)));
  // Three numbers in one cell, or an estimate beside its range in words.
  for (const c of t.cols.filter((q) => !q.made)) {
    const raw = kept(t)
      .map((i) => squash(c.raw[i] ?? ""))
      .filter((r) => r && !REF.test(r));
    if (raw.length < 2 || (READINGS.test(c.name) && !/\bconf/i.test(c.name))) continue;
    const read =
        (re: RegExp, k: number) =>
        (s: string): Got => {
          const q = re.exec(squash(s));
          return q
            ? k === 3
              ? whole(numberOf(q[1]!), numberOf(q[2]!), numberOf(q[3]!))
              : whole(numberOf(q[1]!), numberOf(q[1]!) - numberOf(q[2]!), numberOf(q[1]!) + numberOf(q[2]!))
            : null;
        },
      all = (f: (s: string) => Got) => raw.filter((r) => f(r)).length >= Math.max(2, raw.length * 0.8);
    const three = read(TRIO, 3),
      give = read(GIVE, 2),
      sums = (f: (s: string) => Got) => (r: string[]) => f(r[ix(c)] ?? ""),
      dp = Math.min(4, Math.max(...raw.map(dpIn)));
    if (all(three) && (SURE.test(`${c.name} ${over}`) || RATIO.test(c.name) || SHORT.test(c.name)))
      out.push({
        at: (i) => three(c.raw[i] ?? ""),
        sum: sums(three),
        est: c,
        parts: { est: c.name },
        heads: `${c.name} ${over}`,
        dp,
        worked: [],
        model,
      });
    if (all(give) && SURE.test(`${c.name} ${over}`))
      out.push({
        at: (i) => give(c.raw[i] ?? ""),
        sum: sums(give),
        est: c,
        parts: { est: c.name },
        heads: `${c.name} ${over}`,
        dp,
        worked: [],
        model,
      });
    const pair = raw.filter((r) => PAIR.test(r)).length >= Math.max(2, raw.length * 0.8);
    if (!pair || (c.num && c.type !== "group") || !SURE.test(`${c.name} ${over}`)) continue;
    const ends = (s: string) => {
        const q = PAIR.exec(squash(s));
        return q ? ([numberOf(q[1]!), numberOf(q[2]!)] as const) : null;
      },
      est = middle(
        t,
        cs.filter((q) => q !== c),
        (i) => ends(c.raw[i] ?? ""),
      );
    if (est)
      out.push({
        at: (i) => {
          const e = ends(c.raw[i] ?? "");
          return e ? whole(num(est.c, i), e[0], e[1]) : null;
        },
        sum: (r) => {
          const e = ends(r[ix(c)] ?? "");
          return e ? whole(cell(r, est.c), e[0], e[1]) : null;
        },
        est: est.c,
        parts: { est: est.c.name, range: c.name },
        heads: `${est.c.name} ${c.name} ${over}`,
        dp: Math.min(4, Math.max(est.c.dp, ...raw.map(dpIn))),
        worked: [],
        model,
      });
  }
  // Two columns of limits.
  const lo = headed(cs, LOW),
    hi = headed(cs, HIGH, [lo]),
    est =
      lo && hi
        ? middle(
            t,
            cs.filter((c) => c !== lo && c !== hi),
            (i) => (has(lo, i) && has(hi, i) && num(lo, i) <= num(hi, i) ? [num(lo, i), num(hi, i)] : null),
          )
        : null;
  if (lo && hi && est && (SURE.test(`${lo.name} ${hi.name} ${over}`) || RATIO.test(est.c.name) || SHORT.test(est.c.name)))
    out.push({
      at: (i) => whole(num(est.c, i), num(lo, i), num(hi, i)),
      sum: (r) => whole(cell(r, est.c), cell(r, lo), cell(r, hi)),
      est: est.c,
      parts: { est: est.c.name, low: lo.name, high: hi.name },
      heads: `${est.c.name} ${lo.name} ${hi.name} ${over}`,
      dp: dpOf(est.c, lo, hi),
      worked: [],
      model,
    });
  // An estimate and how far either side of it, the same both ways.
  const half = cs.find(
      (c) =>
        /\u00b1|\+\/?-|\bmargin\b|\bhalf[- ]?width\b/i.test(c.name) &&
        !READINGS.test(c.name) &&
        !/\b(?:s\.?e\.?m?|standard error)\b/i.test(c.name) &&
        SURE.test(`${c.name} ${over} ${/\bmargin of error\b/i.test(c.name) ? "95%" : ""}`),
    ),
    k = half ? cs.indexOf(half) : -1,
    by = half
      ? cs
          .slice(0, k)
          .reverse()
          .find((c) => !COUNT.test(c.name) && !WEIGHT.test(c.name))
      : undefined;
  if (half && by)
    out.push({
      at: (i) => whole(num(by, i), num(by, i) - num(half, i), num(by, i) + num(half, i)),
      sum: (r) => whole(cell(r, by), cell(r, by) - cell(r, half), cell(r, by) + cell(r, half)),
      est: by,
      parts: { est: by.name, half: half.name },
      heads: `${by.name} ${half.name} ${over}`,
      dp: dpOf(by, half),
      worked: [],
      model,
    });
  // A model's coefficients and their standard errors: SPSS leaves the limits out unless it is asked for them.
  const se = cs.find((c) =>
      /^(?:s\.?e\.?(?:\s?\(?(?:b|coef|beta)\)?)?|std\.?\s?err(?:or)?\.?|standard error|std\.?_?error|se\s*\(coef\))$/i.test(c.name.trim()),
    ),
    b = se && cs.find((c) => c !== se && /^(?:b|\u03b2|beta|coef\w*\.?|estimate|est\.?|log.?odds)$/i.test(c.name.trim())),
    ex = cs.find((c) => /^exp\s*\(/i.test(c.name.trim()));
  if (!out.length && se && b && model) {
    const z = t.cols.some((c) => /^(?:z|wald)\b/i.test(c.name.trim())),
      log = !!ex || (z && !!ofIn(m.text)),
      f = log ? Math.exp : (x: number) => x,
      w = !log && n && n > t.n + 1 ? t975(n - t.n - 1) : 1.96,
      of = (v: number, s: number, e?: number) => whole(e !== undefined && Number.isFinite(e) ? e : f(v), f(v - w * s), f(v + w * s));
    out.push({
      at: (i) => of(num(b, i), num(se, i), ex ? num(ex, i) : undefined),
      sum: () => null,
      est: ex ?? b,
      parts: { est: (ex ?? b).name, coef: b.name, se: se.name },
      heads: `${ex?.name ?? b.name} 95% ${over}`,
      dp: log ? 3 : Math.min(4, dpOf(b, se) + 1),
      worked: [
        `The file gives each number's standard error. The range is ${w.toFixed(2)} of them either side${log ? ", turned back from logs" : ""}.`,
      ],
      log,
      model,
    });
  }
  return out;
}
/** The column whose number lies inside every row's range, and nearest the middle of it, on a plain scale or a scale of ratios. */
function middle(t: Table, cs: Col[], ends: (i: number) => readonly [number, number] | null): { c: Col; log: boolean } | null {
  const rows = kept(t).filter((i) => ends(i));
  if (rows.length < 2) return null;
  const off = (v: number, a: number, b: number, log: boolean) => {
    const f = log ? Math.log : (x: number) => x;
    return Math.abs(f(v) - (f(a) + f(b)) / 2) / Math.max(1e-9, f(b) - f(a));
  };
  const over = rows.every((i) => ends(i)![0] > 0),
    of = cs
      .filter((c) => rows.every((i) => has(c, i) && c.num![i]! >= ends(i)![0] - 1e-9 && c.num![i]! <= ends(i)![1] + 1e-9))
      .map((c) => {
        const mean = (log: boolean) => rows.reduce((s, i) => s + off(c.num![i]!, ends(i)![0], ends(i)![1], log), 0) / rows.length,
          flat = mean(false),
          log = over ? mean(true) : 9;
        return { c, off: Math.min(flat, log), log: log < flat };
      })
      .sort((a, b) => a.off - b.off)[0];
  return of && of.off <= 0.2 ? of : null;
}
/** Which kind of ratio, in a word a stranger has. A hazard is a rate: how often it happens to those it hasn't happened to yet. */
function ofIn(s: string): Of | null {
  const k =
    /\b(odds|hazard|risk|rate|incidence|prevalence)[\s_-]*ratios?\b/i.exec(s)?.[1]?.toLowerCase() ??
    (/\b(?:logistic|logit|odds of)\b/i.test(s) ? "odds" : /\b(?:cox|hazard)\b/i.test(s) ? "hazard" : /\bpoisson\b/i.test(s) ? "rate" : "");
  return k === "odds" ? "odds" : k === "risk" ? "risk" : k === "prevalence" ? "chance" : k ? "rate" : null;
}

/** Every way this table holds estimates with their ranges, best first. */
export function find(t: Table, m: Pick<Material, "text" | "tables">): Found[] {
  if (t.n < 2 || t.n > 600) return [];
  const names = namesIn(t);
  if (!names) return [];
  const over = `${t.caption ?? ""} ${(t.over ?? []).join(" ")}`,
    many = /\bn\s*=\s*([\d,]+)/i.exec(over)?.[1],
    n = many ? Number(many.replace(/,/g, "")) : undefined;
  return waysIn(t, m, n)
    .filter((w) => !names.cols.includes(w.est))
    .flatMap((w): Found[] => {
      const all = kept(t).map((i) => ({ i, name: names.at(i), got: w.at(i) })),
        start = all.find((r) => START.test(r.name.trim()))?.name,
        real = all.filter((r) => r.name && !START.test(r.name.trim()) && !NONE.test(r.name.trim())),
        full = real.filter((r) => r.got);
      if (full.length < 2 || full.length < real.length / 2) return [];
      const short = { odds: /\ba?OR\b/, rate: /\b(?:a?HR|IRR|SHR)\b/, risk: /\bRR\b/, chance: /\bPR\b/ },
        said = ofIn(`${w.heads}`) ?? (Object.keys(short) as Of[]).find((k) => short[k].test(w.heads)),
        over0 = full.every((r) => r.got!.lo > 0);
      // "estimate, conf.low, conf.high" says nothing of odds, and the write-up does.
      const plain =
          !said &&
          over0 &&
          w.model &&
          !w.log &&
          ofIn(m.text) &&
          full.every((r) => {
            const g = r.got!,
              q = (f: (x: number) => number) => Math.abs(f(g.v) - (f(g.lo) + f(g.hi)) / 2) / (f(g.hi) - f(g.lo));
            return q(Math.log) <= q((x) => x) + 0.02;
          }),
        ratio = over0 && (!!w.log || RATIO.test(w.est.name) || SHORT.test(w.est.name) || (!!said && /ratio/i.test(w.heads)) || !!plain),
        of = said ?? ofIn(m.text) ?? "odds";
      const line = ratio ? 1 : w.model || EFFECT.test(`${w.est.name} ${t.caption ?? ""}`) ? 0 : null,
        per = t.cols.find((c) => c.num && COUNT.test(c.name.trim())) ?? t.cols.find((c) => c.num && WEIGHT.test(c.name)),
        sig = t.cols.find((c) => SIG.test(c.name.trim())),
        sums = t.sums?.map((r) => ({ r, got: w.sum(r) })).find((r) => r.got),
        sized = !!sums || /\b(?:study|studies|trials?|authors?|papers?|sites?|cent(?:re|er)s?)\b/i.test(names.cols[0]!.name);
      const at = per ? t.cols.indexOf(per) : -1,
        big = (v: number | undefined) => (v !== undefined && Number.isFinite(v) && v > 0 ? v : undefined),
        rows: Row[] = full.map((r) => ({
          name: tidy(r.name),
          ...r.got!,
          ...(sized && per && has(per, r.i) ? { n: big(per.num![r.i]!) } : {}),
          ...(sig && has(sig, r.i) ? { p: chance(sig.raw[r.i]!, sig.raw) } : {}),
        }));
      // Its name says it is all of them together, though no reader of tables took it for a total: it goes to the foot, as what it is.
      const whole = sums || line === null || rows.length < 4 ? [] : rows.filter((r) => pooledName(r.name));
      if (whole.length === 1) rows.push({ ...rows.splice(rows.indexOf(whole[0]!), 1)[0]!, all: true });
      if (sums)
        rows.push({
          name: tidy(sums.r.find((c) => /[a-z]/i.test(c)) ?? "Overall"),
          ...sums.got!,
          all: true,
          ...(at >= 0 && sized ? { n: big(numberOf(sums.r[at] ?? "")) } : {}),
        });
      if (new Set(rows.map((r) => r.name.toLowerCase())).size < rows.length) return [];
      const pct =
          /\b(9\d(?:\.\d+)?|80)\s?%/.exec(w.heads)?.[1] ??
          (/(?:^|[\s_[])0?\.(9\d*)\b/.exec(w.heads)?.[1]?.padEnd(2, "0") ||
            (/0?\.025|2\.5\s?%/.test(w.heads) ? "95" : /\b(9\d(?:\.\d+)?)\s?%\s*(?:c\.?i\b|conf|cred)/i.exec(m.text)?.[1])),
        empty = real.filter((r) => !r.got),
        ref = empty.filter(
          (r) =>
            /\b(?:ref(?:erence)?|baseline)\b/i.test(r.name) ||
            Object.values(w.parts).some((c) => REF.test(squash(t.cols.find((q) => q.name === c)?.raw[r.i] ?? "x"))) ||
            (!!ratio && w.est.num?.[r.i] === 1),
        );
      return [
        {
          rows,
          parts: { name: names.cols[0]!.name, ...(names.cols[1] ? { more: names.cols[1].name } : {}), ...w.parts },
          dp: w.dp,
          ...(w.est.unit ? { unit: w.est.unit } : {}),
          heading: calledIn(w.est.say ?? w.est.name),
          ratio,
          of,
          line,
          ...(pct ? { sure: Number(pct) } : {}),
          ...(n ? { n } : {}),
          base: ref.map((r) => tidy(r.name.replace(/\s*[(,[]?\s*\b(?:ref(?:erence)?|baseline)(?: group)?\b\.?\s*[\])]?/i, ""))),
          gone: empty.filter((r) => !ref.includes(r)).map((r) => tidy(r.name)),
          ...(start ? { start: tidy(start) } : {}),
          worked: w.worked,
        },
      ];
    });
}
