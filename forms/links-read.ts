import { cap, finish, groups, headed, low, made, number, numbers, plural, squash } from "./kit";
import { content, routes, same, THEN } from "./links";
import { outputs } from "./links-output";
import type { Copied, Form, Made, Material, Paper, Table, Told } from "./types";
import type { Recipe } from "../recipe";

/**
 * Finds named things with arrows between them, wherever a student wrote them down: a table of paths, the two regressions side by side, output pasted out of a
 * statistics program, or the write-up's own sentences. All of a project's places are read together, since the arrows are often in a table and the way
 * through in a sentence under it. A number is taken with its sign as it stands, and nothing that isn't there is put in.
 */
export type Said = {
  role: "link" | "through" | "total";
  from: string;
  to: string;
  via?: string[];
  v: number;
  dp: number;
  lo?: number;
  hi?: number;
  /** Under 0.05 where a test was passed, 0.05 and over where it wasn't. */ p?: number;
  /** The sentence it came from. */ words?: string;
  /** Where it came from, the surest first: a table, a program's output, a sentence. */ rank: number;
  /** The numbers are known to be in units of their own, or known not to be. */ own?: boolean;
  unit?: string;
};
export type Found = {
  names: string[];
  proper: string[];
  rows: Said[];
  coef: boolean;
  own: boolean;
  work: boolean;
  sure?: number;
  n?: number;
  who?: string;
  measure: string;
  unit?: string;
  /** The same in full, where the picture prints less of it. */ full?: string;
  /** The table most of them came from, or none where it was the write-up. */ table?: string;
  notes: string[];
  /** Why it can't be drawn as it stands, and what would put it right. */ ask?: string;
};

export const NUM = "[-\\u2212\\u2013]?\\s?(?:\\d+(?:\\.\\d+)?|\\.\\d+)",
  num = (s: string): number => Number(s.replace(/[\u2212\u2013]/g, "-").replace(/\s|,/g, "")),
  dpIn = (s: string): number => /\.(\d+)/.exec(s)?.[1]!.length ?? 0;
const ARROW = /\s*(?:\u2192|\u27f6|\u21d2|-{1,2}>|=>)\s*/,
  RUNS =
    /\b(?:mediat\w*|indirect\w*|structural equation|path (?:analysis|model|diagram|coefficient\w*)|SEM\b|serial|explain\w* (?:most|part|some|all|the link)|through)\b/i;
const text = (m: Material): string => m.wrote ?? m.text;

/* ---------------- names ---------------- */

const VERB =
    "(?:(?:went|goes|go|going) (?:along )?with|(?:(?:was|were|is|are) )?(?:(?:significantly|strongly|weakly|positively|negatively|closely|clearly|also|only|not|moderately) )*(?:linked|related|associated|tied|correlated) (?:to|with)|predict(?:s|ed)?|led to|leads? to|meant|means|reduced|reduces|increased|increases|raised|raises|lowered|lowers|improved|improves|harmed|harms|affected|affects|influenced|influences|drove|drives)",
  THING = "(?:effect|path|pathway|link|association|relationship|relation|coefficient|correlation|influence|impact|route|arrow)s?";

const LEAD =
    /^(?:(?:and|but|while|that|also|then|so|in turn|people|those|students|with|the|(?:in)?direct (?:effects?|paths?|links?)(?: of)?|a|an|their|own|participants['\u2019]?|having|being|more|less|higher|lower|better|worse|poorer|poor|good|greater|stronger|weaker|longer|shorter|fewer|larger|smaller|increased|reduced|decreased|increasing|frequent|heavier|lighter|levels? of|amounts? of|degrees? of|scores? (?:on|for)|standardi[sz]ed|significant(?:ly)?)\s+)+/i,
  TAIL =
    /(?:\s+(?:significantly|strongly|positively|negatively|directly|also|in turn|then|clearly|only|scores?|levels?|itself|and|was|were|is|are|had|has|by|with|in|on|at|of|for|to|the|a|which|who|that))+$/i;
/** A thing's name out of a phrase: "more phone use" is phone use. */
export const phrase = (s: string): string => {
  let t = squash(
    s
      .replace(new RegExp(`^.*\\b${THING} (?:of|between|from) `, "i"), "")
      .replace(/\([^)]*\)|["\u201c\u201d*_`]/g, " ")
      .replace(/[,;:.?!]+$/, "")
      .trim(),
  );
  for (let k = 0; k < 3; k++) t = t.replace(LEAD, "").replace(TAIL, "").trim();
  return t;
};
/** A name as a table's own cell has it. */
const cell = (s: string): string =>
  squash(
    s
      .replace(/[*`"\u201c\u201d]/g, " ")
      .replace(/\([^)]*\)\s*$/, " ")
      .replace(/^(?:the|a|an) /i, "")
      .trim(),
  );
const good = (s: string): boolean => /[A-Za-z]{2}/.test(s) && s.length <= 40 && s.split(/\s+/).length <= 5 && content(s).length > 0;
const alike = (a: string[], b: string[]): boolean =>
  a.every((w) =>
    b.some(
      (x) =>
        same(x, w) ||
        (w.length >= 4 && x.startsWith(w)) ||
        (w.length >= 4 && w.replace(/(?:_\w*|\d+)$/, "").length >= 4 && x.startsWith(w.replace(/(?:_\w*|\d+)$/, ""))),
    ),
  );
/** The different things among all the names given to them. "Phone" and "phone use" are one, unless "phone" could be two of them. */
function things(phrases: string[], text: string): { names: string[]; proper: string[]; of: (s: string) => string } {
  const seen = [...new Set(phrases.map((p) => p))],
    C = seen.map((s) => content(s.replace(/_/g, " "))),
    root = seen.map((_, i) => i),
    find = (i: number): number => (root[i] === i ? i : find(root[i]!));
  const order = seen.map((_, i) => i).sort((a, b) => C[b]!.length - C[a]!.length || seen[b]!.length - seen[a]!.length);
  for (const i of order) {
    const over = order.filter(
        (j) =>
          j !== i &&
          (C[j]!.length > C[i]!.length || (C[j]!.length === C[i]!.length && order.indexOf(j) < order.indexOf(i))) &&
          C[i]!.length > 0 &&
          alike(C[i]!, C[j]!),
      ),
      kinds = new Set(over.map(find));
    if (kinds.size === 1) root[i] = [...kinds][0]!;
  }
  // What a thing is called on the picture: the name used most among those that say most, never a file's own short code while there are words.
  const tidy = (s: string) => squash(s.replace(/_/g, " ")),
    named = new Map<number, string>();
  for (const r of new Set(seen.map((_, i) => find(i)))) {
    const all = seen.filter((_, i) => find(i) === r),
      few = (s: string) => (/[_\d]|^[A-Z]{2,6}$|^[a-z]{1,4}$/.test(s) ? 1 : 0),
      best = [...all].sort(
        (a, b) =>
          few(a) - few(b) ||
          Number(content(b).length > 1) - Number(content(a).length > 1) ||
          phrases.filter((p) => p === b).length - phrases.filter((p) => p === a).length,
      )[0]!;
    named.set(r, cap(tidy(best)));
  }
  const names = [...new Set(named.values())];
  return {
    names,
    proper: names.filter((n) => {
      const w = n.split(" ")[0]!;
      return /^[A-Z][a-z]/.test(w) && w.length > 1
        ? !new RegExp(`(?<![A-Za-z])${w.toLowerCase().replace(/[^a-z]/g, ".")}`).test(text) &&
            new RegExp(`[a-z,] ${w.replace(/[^A-Za-z]/g, ".")}`).test(text)
        : false;
    }),
    of: (s) => named.get(find(seen.indexOf(s)))!,
  };
}

/* ---------------- out of sentences ---------------- */

const LABEL =
  /^(?:\u03b2|b|beta|B|r|a|c['\u2019\u2032]?|ab|a\s?[*\u00d7x]\s?b|std\.? ?\u03b2|coef\w*|estimate|effect|path|indirect effect|direct effect|total effect|standardi[sz]ed (?:\u03b2|beta))$/i;
const INTERVAL = new RegExp(
    `(?:\\bCIs?\\b|\\bintervals?\\b|\\blimits\\b|\\brang(?:e|ed|ing)\\b|\\[)[^\\d.\\u2212\\u2013\\]-]{0,34}(${NUM})\\s*(?:to|and|,|;|\\u2013|-)\\s*(${NUM})`,
    "i",
  ),
  PV = /\bp\s*([<>=\u2264\u2265]|less than|under|over)\s*(\d?\.\d+)/i,
  NOSIG =
    /\b(?:not (?:statistically )?significant|non-?significant|n\.?s\.?(?=[\s),;]|$)|(?:includ\w+|cross\w+|contain\w+|span\w+) (?:zero|nought|0\b))/i;
/** What a test found, kept only as passed or not: nobody is shown a p that isn't in the write-up. */
export const passed = (s: string): number | undefined => {
  const p = PV.exec(s);
  if (p) {
    const v = Number(p[2]);
    return /^(?:>|\u2265|over)/.test(p[1]!) ? Math.max(0.05, v) : p[1] === "=" ? v : Math.min(v, 0.049);
  }
  return NOSIG.test(s) ? 0.05 : undefined;
};

type Ends = { x?: string; y?: string; via: string[] };
function sentencesOf(m: Material): { out: Said[]; ends: Ends } {
  const out: Said[] = [],
    ends: Ends = { via: [] },
    all = m.sentences.filter((s) => !/\|/.test(s.text)).map((s) => s.text);
  // Who stands between whom, wherever it is said in so many words.
  const between = new RegExp(
      `${THING} (?:of|between|from) ([^,.;()]{3,50}?) (?:and|on|to|with) ([^,.;()]{3,40}?) (?:was|is|were|runs?|ran|goes|went|worked|works|may be|could be|seem\\w*|appear\\w*)[^.;]{0,30}? ?(?:mediated by|through|via|explained by|by way of) ([^,.;()]{3,40}?)(?=$|[,.;()]| and | with | in | as | was | rather )`,
      "i",
    ),
    middle = new RegExp(
      `([^,.;()]{3,40}?) (?:partly |partially |fully |significantly |would |might |could |may )*(?:mediat\\w+|explain\\w*|carr(?:y|ies|ied)) (?:most of |part of |some of |all of |much of )?the ${THING} (?:between|of|from) ([^,.;()]{3,50}?) (?:and|on|to|with) ([^,.;()]{3,40}?)(?=$|[,.;()]| in | with | among | for )`,
      "i",
    );
  for (const s of all) {
    const a = between.exec(s),
      b = middle.exec(s),
      t = a ? [a[1]!, a[2]!, a[3]!] : b ? [b[2]!, b[3]!, b[1]!.replace(/^.*\b(?:whether|if|that|how|suggests?|think)\s+/i, "")] : null;
    if (!t) continue;
    const [x, y, v] = t.map(phrase);
    if ([x!, y!, v!].every(good)) {
      ends.x ??= x;
      ends.y ??= y;
      ends.via.push(v!);
    }
  }
  for (const s of all) {
    const spans = [...s.matchAll(new RegExp(INTERVAL.source, "gi"))].map((q) => [q.index, q.index + q[0].length] as const),
      marks = [...s.matchAll(new RegExp(`(?<![\\w.])(${NUM})(?![\\w%\\u00b0]|\\.\\d|\\s?%)`, "g"))].map((q) => ({
        at: q.index,
        end: q.index + q[0].length,
        raw: q[1]!,
      })),
      taken = (k: number): boolean => {
        const before = s.slice(0, marks[k]!.at).trimEnd(),
          eq = /([A-Za-z\u03b2\u00d7*'\u2019\u2032. ]{1,28}?)\s*=\s*$/.exec(s.slice(0, marks[k]!.at));
        if (!/\./.test(marks[k]!.raw) || spans.some(([a, b]) => marks[k]!.at > a && marks[k]!.at < b)) return true;
        if (/(?:[<>\u2264\u2265]|\bto|\bfrom|\band|\[)$/i.test(before) || /\bp\s*=$/i.test(before)) return true;
        if (eq) {
          const lab = eq[1]!.trim().split(/[,;(]/).at(-1)!.trim();
          return !LABEL.test(lab) && !LABEL.test(lab.split(/\s+/).at(-1)!);
        }
        return !(
          (/[(\[]$/.test(before) && !/[\u2013-]\s*$/.test(before)) ||
          /\b(?:was|is|were|of|at|by|only|just|about|coefficient|to be|came to|being|fell to|dropped to|down to|\u03b2|beta)$/i.test(before) ||
          /:$/.test(before)
        );
      };
    let from = 0;
    marks.forEach((mk, k) => {
      if (taken(k)) return;
      const next = marks.findIndex((q, j) => j > k && !taken(j)),
        stop =
          next < 0
            ? s.length
            : Math.max(
                mk.end,
                s.slice(0, marks[next]!.at).search(/[;,][^,;]*$/) > mk.end ? s.slice(0, marks[next]!.at).lastIndexOf(",") : marks[next]!.at,
              ),
        tail = s.slice(mk.end, stop),
        before = s.slice(from, mk.at).replace(/[(\[]?\s*(?:[A-Za-z\u03b2'\u2019\u2032*\u00d7. ]{1,28}=)?\s*$/, ""),
        clause = before.replace(/^[\s,;).\]]*(?:\d%[^,;)]*[),;]\s*)?(?:and |but |while |whereas |then )*/i, "");
      from = mk.end;
      const iv = INTERVAL.exec(tail),
        v = num(mk.raw),
        lo = iv ? num(iv[1]!) : undefined,
        hi = iv ? num(iv[2]!) : undefined,
        inside = lo !== undefined && hi !== undefined && lo <= hi && v >= lo - 1e-9 && v <= hi + 1e-9,
        p = passed(tail);
      if (
        /\b(?:R\u00b2|r-squared|alpha|mean|average|SD|SE|standard (?:deviation|error)|model fit|CFI|RMSEA|TLI|SRMR|variance|cronbach\w*|out of|reliab\w*)\b/i.test(
          clause.slice(-60),
        ) ||
        Math.abs(v) > 60
      )
        return;
      const base = { v, dp: dpIn(mk.raw), ...(inside ? { lo: lo!, hi: hi! } : {}), ...(p !== undefined ? { p } : {}), words: squash(s), rank: 2 };
      const pair = new RegExp(
          `(?:${THING}[^.;]*? )?(?:of|between|from) ([^,.;()]{3,50}?) (?:and|on|to|with) ([^,.;()]{3,40}?)(?=$|[,.;()]| was | is | were | through | via | had | came | fell | dropped )`,
          "i",
        ).exec(clause),
        arrows =
          clause.split(ARROW).length > 1
            ? clause.split(ARROW).map((q, i, a) =>
                phrase(
                  i === 0
                    ? q
                        .split(/[,;:(]/)
                        .at(-1)!
                        .split(/\s+/)
                        .slice(-4)
                        .join(" ")
                    : i === a.length - 1
                      ? q.split(/[,;:()]| was | is | had /)[0]!
                      : q,
                ),
              )
            : null,
        via = /\b(?:through|via|by way of)\s+([^,.;()]{3,40}?)(?=$|[,.;()]| was | is | were | came | on | to | had )/i.exec(clause)?.[1],
        A = pair && good(phrase(pair[1]!)) ? phrase(pair[1]!) : undefined,
        B = pair && good(phrase(pair[2]!)) ? phrase(pair[2]!) : undefined;
      if (arrows && arrows.length > 2 && arrows.every(good)) {
        out.push({ role: "through", from: arrows[0]!, to: arrows.at(-1)!, via: arrows.slice(1, -1), ...base });
        return;
      }
      if (/\bindirect\b/i.test(clause) || (via && new RegExp(`\\b${THING}\\b`, "i").test(s.slice(0, mk.at)))) {
        out.push({ role: "through", from: A ?? "", to: B ?? "", ...(via && good(phrase(via)) ? { via: [phrase(via)] } : {}), ...base });
        return;
      }
      if (
        /\btotal\b/i.test(clause) ||
        /\b(?:without|before|ignoring|leaving out)\b[^,;]{2,40}\b(?:in|added|adding|included?|including|model|control\w*)\b|\bbefore (?:adding|including|controlling)\b/i.test(
          clause,
        )
      ) {
        out.push({ role: "total", from: A ?? "", to: B ?? "", ...base });
        return;
      }
      if (arrows && arrows.every(good)) {
        if (arrows.length === 2) out.push({ role: "link", from: arrows[0]!, to: arrows[1]!, ...base });
        else out.push({ role: "through", from: arrows[0]!, to: arrows.at(-1)!, via: arrows.slice(1, -1), ...base });
        return;
      }
      if (/\bdirect\b/i.test(clause)) {
        out.push({ role: "link", from: A ?? "", to: B ?? "", ...base });
        return;
      }
      const did = new RegExp(`^(.*?)\\b${VERB}\\b(.*)$`, "i").exec(clause);
      if (did) {
        const a = phrase(
            did[1]!
              .split(/[,;:]|\b(?:while|whereas|but|that|and)\b/i)
              .filter((x) => x.trim())
              .at(-1) ?? "",
          ),
          b = phrase(did[2]!.split(/[,;:]|\b(?:while|whereas|but|among|when|after|once|even|and)\b/i)[0]!);
        if (good(a) && good(b)) {
          out.push({ role: "link", from: a, to: b, ...base });
          return;
        }
      }
      if (A && B && new RegExp(`\\b${THING}\\b`, "i").test(clause)) out.push({ role: "link", from: A, to: B, ...base });
    });
  }
  return { out, ends };
}
/** "The indirect path was −0.20" goes from the first of them to the last, which the arrows say where the sentence doesn't. */
export function withEnds(out: Said[], ends: Ends): Said[] {
  const L = out.filter((q) => q.role === "link" && q.from && q.to),
    near = (a: string, b: string) => {
      const A = content(a),
        B = content(b);
      return A.length > 0 && B.length > 0 && (alike(A, B) || alike(B, A));
    },
    chain = L.flatMap((a) => L.filter((b) => b !== a && near(a.to, b.from) && !near(a.from, b.to)).map((b) => ({ x: a.from, m: a.to, y: b.to }))),
    x = chain[0]?.x ?? ends.x,
    y = chain[0]?.y ?? ends.y,
    mids = chain.length ? chain.map((c) => c.m) : ends.via;
  return out.flatMap((q) => {
    const from = q.from || x,
      to = q.to || y;
    if (!from || !to || near(from, to)) return [];
    if (q.role !== "through") return [{ ...q, from, to }];
    const via = q.via ?? (new Set(mids.map((m) => mids.find((k) => near(k, m)))).size === 1 ? [mids[0]!] : undefined);
    return via && !via.some((v) => near(v, from) || near(v, to)) ? [{ ...q, from, to, via }] : [];
  });
}

/* ---------------- out of tables ---------------- */

const FROM =
    /^(?:from|predictor|cause|independent(?: variable)?|iv|source|rhs|rval|antecedent|exogenous|explanatory(?: variable)?|start|prey|resource|giver|food|eaten|donor)s?\b/i,
  TO =
    /^(?:to|outcome|dependent(?: variable)?|dv|target|lhs|lval|consequent|endogenous|response|end|predator|consumer|destination|eater|eaten by|receiver|recipient)s?\b/i,
  COEF =
    /^(?:std\.?|standardi[sz]ed|unstandardi[sz]ed|path)?[\s_.-]*(?:\u03b2|beta|b|coef\w*|estimate|est\w*|effect(?: size)?|weight|loading|strength|std\.?all|all|path coefficient|value|r)(?:\s*\(.*\))?$|\b(?:path|regression|standardi[sz]ed) (?:coefficient|estimate|weight|effect)|std\.all/i,
  LOW = /\b(?:ll|lower|low|2\.5 ?%|llci|bootllci|ci[._ ]?low\w*|lcl)\b|lower|llci/i,
  HIGH = /\b(?:ul|upper|high|97\.5 ?%|ulci|bootulci|ci[._ ]?up\w*|ucl)\b|upper|ulci/i,
  CI = /\b(?:ci|confidence|interval|range)\b/i,
  PCOL = /^(?:p|sig\.?|p[\s_.-]*value|pr\(.*\)|p\(.*\)|p[.>|].*)$/i;
type Cells = { heads: string[]; rows: string[][]; caption: string };
const cellsOf = (t: Table): Cells => ({
  heads: t.cols.filter((c) => !c.made).map((c) => c.name),
  rows: Array.from({ length: t.n }, (_, i) => t.cols.filter((c) => !c.made).map((c) => c.raw[i] ?? "")),
  caption: `${t.caption ?? ""} ${(t.over ?? []).join(" ")}`,
});
/** "−0.37***", "0.53 (0.06)", ".12": the number, and what its stars say. */
export function starred(s: string): { v: number; dp: number; p?: number; lo?: number; hi?: number } | null {
  const q = new RegExp(`^\\s*(${NUM})\\s*(\\*{1,3}|\\u2020|n\\.?s\\.?)?`).exec(s);
  if (!q || !/\d/.test(q[1]!)) return null;
  const iv = INTERVAL.exec(s) ?? new RegExp(`\\((${NUM})\\s*(?:to|,|;)\\s*(${NUM})\\)`).exec(s),
    rest = passed(s);
  return {
    v: num(q[1]!),
    dp: dpIn(q[1]!),
    ...(q[2]?.startsWith("*") ? { p: 0.049 } : q[2] ? { p: 0.05 } : rest !== undefined ? { p: rest } : {}),
    ...(iv ? { lo: num(iv[1]!), hi: num(iv[2]!) } : {}),
  };
}
const twoIn = (s: string): [number, number] | null => {
  const q = new RegExp(`(${NUM})\\s*(?:to|,|;|\\u2013|-)\\s*(${NUM})`).exec(s.replace(/[[\]()]/g, " "));
  return q ? [num(q[1]!), num(q[2]!)] : null;
};

function tableOf(t: Table, story: boolean): Said[] {
  const { heads, rows, caption } = cellsOf(t);
  if (t.n > 60 || heads.length < 2) return [];
  const at = (re: RegExp, not: number[] = []) => heads.findIndex((h, i) => !not.includes(i) && re.test(h.trim())),
    isNum = (i: number) => rows.filter((r) => starred(r[i] ?? "")).length >= Math.max(1, rows.length * 0.6),
    op = at(/^op$/i),
    pc = at(PCOL),
    lo = at(LOW),
    hi = at(HIGH, [lo]),
    ci = heads.findIndex((h, i) => i !== lo && i !== hi && CI.test(h) && rows.some((r) => twoIn(r[i] ?? ""))),
    all = heads.map((_, i) => i).filter((i) => COEF.test(heads[i]!.trim()) && isNum(i) && i !== pc),
    best = all.find((i) => /std\.?all|(?<!un)standardi[sz]ed|\u03b2|beta/i.test(heads[i]!)) ?? all[0],
    own =
      best === undefined
        ? undefined
        : /unstandardi[sz]ed|^b$/.test(heads[best]!.trim()) || /unstandardi[sz]ed/i.test(caption)
          ? true
          : /std\.?all|standardi[sz]ed|\u03b2|beta/i.test(`${heads[best]} ${caption}`)
            ? false
            : undefined;
  const value = (r: string[], c: number): Pick<Said, "v" | "dp" | "lo" | "hi" | "p" | "rank" | "own"> | null => {
    const n = starred(r[c] ?? "");
    if (!n) return null;
    const two = ci >= 0 ? twoIn(r[ci] ?? "") : lo >= 0 && hi >= 0 ? [starred(r[lo] ?? "")?.v, starred(r[hi] ?? "")?.v] : null,
      raw = pc >= 0 ? squash(r[pc] ?? "") : "",
      p = raw
        ? (passed(/^p/i.test(raw) ? raw : /^[<>=]/.test(raw) ? `p ${raw}` : `p = ${raw}`) ?? (/^0?\.0+$/.test(raw) ? 0.0001 : undefined))
        : undefined;
    return {
      ...n,
      ...(two && two[0] !== undefined && two[1] !== undefined && two[0] <= n.v + 1e-6 && n.v <= two[1] + 1e-6 ? { lo: two[0], hi: two[1] } : {}),
      ...(p !== undefined ? { p } : {}),
      rank: 0,
      ...(own === undefined ? {} : { own }),
    };
  };
  // A row for each arrow, its two ends in columns of their own.
  const f = at(FROM),
    o = at(TO, [f]);
  if (f >= 0 && o >= 0 && best !== undefined) {
    const out = rows.flatMap((r): Said[] => {
      const n = value(r, best),
        a = cell(r[f]!),
        b = cell(r[o]!),
        k = op >= 0 ? r[op]!.trim() : "~";
      if (!n) return [];
      if (k === ":=") {
        const name = r[at(/^(?:lhs|lval|label)$/i)] ?? r[o]!;
        return /ind|^ab$|med/i.test(name)
          ? [{ role: "through", from: "", to: "", ...n }]
          : /tot/i.test(name)
            ? [{ role: "total", from: "", to: "", ...n }]
            : [];
      }
      return k === "~" && good(a) && good(b) ? [{ role: "link", from: a, to: b, ...n }] : [];
    });
    if (out.length > 1) return out;
  }
  // A row for each arrow, its name an arrow itself.
  const l = heads.findIndex((_, i) => rows.filter((r) => /[A-Za-z]/.test(r[i] ?? "") && !starred(r[i] ?? "")).length >= rows.length * 0.8);
  if (l >= 0 && best !== undefined) {
    const out = rows.flatMap((r): Said[] => {
      const n = value(r, best),
        name = squash(r[l]!),
        inner = /\(([^)]*(?:\u2192|->|\bto\b|\bon\b|\bvia\b|\bthrough\b)[^)]*)\)/.exec(name)?.[1],
        body =
          inner ??
          name
            .replace(/^(?:path\s*)?[abc]\d?['\u2019\u2032]?\s*[:.)-]\s*/i, "")
            .replace(/^(?:direct|indirect|total)(?: effect| path| link)?\s*[:(,-]\s*/i, "");
      if (!n) return [];
      const parts = body.split(ARROW).map((q) => cell(q));
      const kind = /\bindirect\b|\bvia\b|\bthrough\b|\bmediat/i.test(name)
        ? ("through" as const)
        : /\btotal\b|\bc\b(?!['\u2019\u2032])/i.test(name) && !/\bdirect\b/i.test(name)
          ? ("total" as const)
          : ("link" as const);
      if (parts.length > 2 && parts.every(good)) return [{ role: "through", from: parts[0]!, to: parts.at(-1)!, via: parts.slice(1, -1), ...n }];
      const two =
          parts.length === 2
            ? parts
            : (() => {
                const q = /^(?:effect of )?(.+?)\s+(?:to|on)\s+(.+?)(?:\s+(?:via|through)\s+(.+))?$/i.exec(body);
                return q ? [cell(q[1]!), cell(q[2]!)] : null;
              })(),
        via = /\b(?:via|through)\s+([^,;()]+)/i.exec(name)?.[1];
      if (kind === "through")
        return [
          {
            role: kind,
            from: two?.[0] && good(two[0]) && !/indirect/i.test(two[0]) ? two[0] : "",
            to: two?.[1] && good(two[1]) ? two[1] : "",
            ...(via && good(phrase(via)) ? { via: [phrase(via)] } : {}),
            ...n,
          },
        ];
      if (two && two.every(good) && !/^(?:in)?direct\b|^total\b/i.test(two[0]!)) return [{ role: kind, from: two[0]!, to: two[1]!, ...n }];
      return kind === "total" || /\bdirect\b|\bc['\u2019\u2032]/i.test(name) ? [{ role: kind, from: "", to: "", ...n }] : [];
    });
    if (out.length > 1 && out.some((q) => q.from)) return out;
  }
  // Two regressions side by side: what predicts, down the side, and what is predicted, along the top. One of them has to be both, or nothing goes through anything.
  if (l === 0 && story) {
    const cols = heads
        .map((_, i) => i)
        .filter(
          (i) =>
            i > 0 &&
            good(phrase(heads[i]!)) &&
            isNumOrBlank(rows, i) &&
            !PCOL.test(heads[i]!) &&
            !LOW.test(heads[i]!) &&
            !HIGH.test(heads[i]!) &&
            !/^(?:se|s\.e\.|t|z|n|sd|m|mean)$/i.test(heads[i]!.trim()),
        ),
      side = rows.map((r) => cell(r[0]!)),
      both = cols.filter((c) =>
        side.some((s) => good(s) && alike(content(s), content(phrase(heads[c]!))) && alike(content(phrase(heads[c]!)), content(s))),
      ); // Where some have stars, one without any wasn't clear of nothing.
    const stars = rows.some((r) => cols.some((c) => /\d\s*\*/.test(r[c] ?? "")));
    if (cols.length > 1 && both.length)
      return cols.flatMap((c) =>
        rows.flatMap((r, i): Said[] => {
          const n = starred(r[c] ?? "");
          return n &&
            good(side[i]!) &&
            !/^(?:constant|intercept|\(intercept\)|r\u00b2|r2|n|f|adj\w*|observations|r-squared)\b/i.test(side[i]!) &&
            !alike(content(side[i]!), content(phrase(heads[c]!)))
            ? [
                {
                  role: "link",
                  from: side[i]!,
                  to: cell(heads[c]!),
                  ...(stars ? { p: 0.05 } : {}),
                  ...n,
                  rank: 0,
                  ...(own === undefined
                    ? /unstandardi[sz]ed/i.test(caption)
                      ? { own: true }
                      : /standardi[sz]ed|\u03b2|beta/i.test(caption)
                        ? { own: false }
                        : {}
                    : { own }),
                },
              ]
            : [];
        }),
      );
  }
  return [];
}
const isNumOrBlank = (rows: string[][], i: number): boolean =>
  rows.every((r) => !squash(r[i] ?? "") || /^[-\u2013\u2014]$/.test(squash(r[i]!)) || !!starred(r[i]!)) && rows.some((r) => starred(r[i] ?? ""));

/* ---------------- all of it together ---------------- */

const memo = new WeakMap<Material, { found: Found; at: string } | null>();
/** No box can lead back to itself: a picture that runs from cause to effect has no place for it. */
const runs = (names: string[], L: Said[]): boolean => {
  const left = new Set(names);
  for (let t = 0; t < names.length; t++) for (const n of [...left]) if (!L.some((l) => l.to === n && left.has(l.from))) left.delete(n);
  return !left.size;
};
const people = (m: Material, text: string): { n?: number; who?: string } => {
  const sizes = new Set(m.tables.filter((t) => !t.made).map((t) => t.n));
  for (const q of text.matchAll(
    /(?<![\d.,])(\d{2,5}|\d{1,3},\d{3}) ((?:[a-z-]+ ){0,2}?)(students|people|participants|adults|pupils|patients|nurses|teachers|parents|children|teenagers|adolescents|undergraduates|employees|workers|staff|respondents|women|men|players|drivers|runners|customers|households)\b/gi,
  )) {
    const n = Number(q[1]!.replace(/,/g, ""));
    if (
      sizes.has(n) ||
      /\b(?:filled|took part|answered|completed|surveyed|asked|sample|recruited|responded)\b/i.test(
        text.slice(Math.max(0, q.index - 60), q.index + 90),
      )
    )
      return { n, who: q[3]!.toLowerCase() };
  }
  const N = /\bN\s*=\s*(\d{2,5})\b/.exec(text)?.[1];
  return N ? { n: Number(N), who: "people" } : {};
};

function strengths(m: Material): { found: Found; at: string } | null {
  const had = memo.get(m);
  if (had !== undefined) return had;
  memo.set(m, null);
  const T = text(m),
    story = RUNS.test(T);
  if (
    !story &&
    !m.tables.some((t) => !t.made && t.n <= 60 && t.cols.some((c) => FROM.test(c.name) || ARROW.test(c.raw[0] ?? "") || /^op$/i.test(c.name)))
  )
    return null;
  const real = m.tables.filter((t) => !t.made),
    per = real.map((t) => ({ t, q: tableOf(t, story) })),
    flat = per.flatMap((x) => x.q),
    { out: said, ends } = story ? sentencesOf(m) : { out: [], ends: { via: [] } },
    print = story
      ? outputs(
          m.text,
          said.map((q) => q.v),
        )
      : [],
    pool = withEnds([...flat, ...print, ...said], ends);
  if (pool.length < 2) return null;
  const phrases = pool.flatMap((q) => [q.from, q.to, ...(q.via ?? [])]),
    K = things(phrases, T),
    rows: Said[] = [];
  for (const q of [...pool].sort((a, b) => a.rank - b.rank)) {
    const r = { ...q, from: K.of(q.from), to: K.of(q.to), ...(q.via ? { via: q.via.map(K.of) } : {}) };
    if (r.from === r.to || r.via?.some((v) => v === r.from || v === r.to)) continue;
    const had = rows.find((x) => x.role === r.role && x.from === r.from && x.to === r.to && (x.via ?? []).join() === (r.via ?? []).join());
    if (!had) {
      rows.push(r);
      continue;
    }
    if (Math.abs(had.v - r.v) <= 0.51 * 10 ** -Math.min(had.dp, r.dp)) {
      if (had.lo === undefined && r.lo !== undefined) {
        had.lo = r.lo;
        had.hi = r.hi;
      }
      had.p ??= r.p;
      had.words ??= r.words;
    }
  }
  // "r = −0.29 on its own" beside a direct −0.09: the one with something in between left out is the whole.
  const L = rows.filter((r) => r.role === "link"),
    names = K.names.filter((n) => L.some((l) => l.from === n || l.to === n)),
    mid = L.flatMap((a) => L.filter((b) => a.to === b.from).map((b) => [a, b] as const));
  if (!mid.length || names.length > 12 || L.length > 24 || !runs(names, L)) return null;
  const ways = rows.filter((r) => r.role === "through" && r.via!.every((v) => names.includes(v)) && names.includes(r.from) && names.includes(r.to)),
    tot = rows.filter((r) => r.role === "total" && names.includes(r.from) && names.includes(r.to));
  if (!story && L.length < 3) return null;
  const keep = [...L, ...ways, ...tot],
    told = keep.map((r) => r.own).filter((x) => x !== undefined),
    own = told.includes(true)
      ? true
      : told.includes(false) || (/(?<!un)standardi[sz]ed|\u03b2/i.test(T) && !/unstandardi[sz]ed/i.test(T))
        ? false
        : L.some((l) => Math.abs(l.v) > 1.2),
    top = per.filter((x) => x.q.length).sort((a, b) => b.q.length - a.q.length)[0],
    sure = Number(
      /\b(9\d(?:\.\d)?)\s?%\s?(?:CI|confidence|interval|credible|bootstrap)/i.exec(T)?.[1] ??
        /level of confidence for all confidence intervals in output:\s*(\d\d(?:\.[1-9])?)/i.exec(m.text)?.[1] ??
        (keep.some((r) => r.lo !== undefined) ? (/\b(9\d) ?% /.exec(T)?.[1] ?? 0) : 0),
    );
  let ask: string | undefined;
  for (const w of ways) {
    const a = L.find((l) => l.from === w.from && l.to === w.via![0]),
      b = L.find((l) => l.from === w.via!.at(-1) && l.to === w.to);
    if (w.via!.length === 1 && a && b && Math.abs(w.v) > 0.02 && a.v * b.v * w.v < 0)
      ask = `${number(a.v, a.dp)} times ${number(b.v, b.dp)} is ${a.v * b.v < 0 ? "below" : "above"} nothing, and your indirect effect is ${number(w.v, w.dp)}. Which of the three has the wrong sign?`;
  }
  const work = !ways.length && story && L.some((d) => routes(L, d.from, d.to).length),
    found: Found = {
      names,
      proper: K.proper.filter((n) => names.includes(n)),
      rows: keep,
      coef: true,
      own,
      work,
      ...(sure ? { sure } : {}),
      ...people(m, T),
      measure: own ? "Coefficient" : "Strength",
      ...(top && top.q.length > 1 ? { table: top.t.id } : {}),
      notes: [...(work ? ["The way through is the numbers on its two arrows multiplied."] : [])],
      ...(ask ? { ask } : {}),
    },
    out = { found, at: found.table ?? real[0]?.id ?? "" };
  memo.set(m, out);
  return out;
}

/** What the amounts are in. "kJ/m2/yr" is said whole behind the press and "kJ" on the picture. */
const UNIT =
  /^(?:[kKMGT]?(?:Wh|WH|wh|J|W|g|cal)|kcal|t|tonnes?|kg|mg|litres?|l|L|ML|ml|m3|m\u00b3|people|patients|students|customers|[\u00a3$\u20ac][kmb]?(?:n|illion)?)$/;
function unitOf(c: { name: string; unit?: string }): { unit?: string; full?: string } {
  const all = squash(c.unit ?? /[([]([^)\]]+)[)\]]/.exec(c.name)?.[1] ?? c.name),
    one = all.split(/\s*\/\s*|\s+/)[0]!;
  return UNIT.test(one) ? { unit: one, ...(all !== one ? { full: all } : {}) } : c.unit ? { unit: c.unit } : {};
}
/** Amounts that go from one thing to the next, where something both takes and gives: a food web, the energy through a house, money through a budget. */
function amounts(t: Table): Found | null {
  if (t.n > 24 || t.n < 3) return null;
  const C = t.cols.filter((c) => !c.made && !c.num),
    f = headed(C, FROM),
    o = headed(C, TO, [f]);
  if (!f || !o) return null;
  const V = numbers(t, 3).filter((c) => !PCOL.test(c.name) && !LOW.test(c.name) && !HIGH.test(c.name)),
    v = V[0];
  if (
    V.length !== 1 ||
    !v ||
    (COEF.test(v.name.trim()) && !v.unit) ||
    Array.from(v.num!).some((x) => x < 0) ||
    (/\b(?:dist\w*|length|met(?:re|er)s?|km|kilomet\w+|miles?|minutes?|mins?|hours?|time|duration|speed|price|fare|year|rank|score|similarity)\b/i.test(
      v.name,
    ) &&
      !/\b(?:kwh|per|\/|energy|a year)/i.test(v.name))
  )
    return null;
  const rows = Array.from({ length: t.n }, (_, i): Said | null => {
      const a = cap(squash(f.raw[i] ?? "")),
        b = cap(squash(o.raw[i] ?? "")),
        x = v.num![i]!;
      return a && b && a !== b && Number.isFinite(x) && x > 0 ? { role: "link", from: a, to: b, v: x, dp: v.dp, rank: 0 } : null;
    }).filter((x): x is Said => !!x),
    names = [...new Set(rows.flatMap((r) => [r.from, r.to]))];
  if (
    rows.length < 3 ||
    names.length < 4 ||
    names.length > 12 ||
    new Set(rows.map((r) => `${r.from}|${r.to}`)).size < rows.length ||
    !rows.some((a) => rows.some((b) => a.to === b.from)) ||
    !runs(names, rows)
  )
    return null;
  // Something that hands on more than it was given isn't on the way of anything: trips between towns only look like a flow.
  const got = (n: string) => rows.reduce((a, r) => a + (r.to === n ? r.v : 0), 0),
    gave = (n: string) => rows.reduce((a, r) => a + (r.from === n ? r.v : 0), 0);
  if (
    names.some((n) => got(n) > 0 && gave(n) > got(n) * 1.25) &&
    !/\b(?:eat\w*|prey|predator|energy|biomass|food web|flows?)\b/i.test(`${t.cols.map((c) => c.name).join(" ")} ${t.caption ?? ""}`)
  )
    return null;
  return {
    names,
    proper: names.filter((n) => /[a-z] [A-Z]/.test(n)),
    rows,
    coef: false,
    own: false,
    work: false,
    measure: cap(v.say ?? v.name),
    ...unitOf(v),
    table: t.id,
    notes:
      t.n > rows.length
        ? [`${number(t.n - rows.length)} ${plural("row", t.n - rows.length)} with no amount ${t.n - rows.length > 1 ? "are" : "is"} left out.`]
        : [],
  };
}

export type Reading = { set: NonNullable<Recipe["set"]>; says: string; found: Found };
export function read(t: Table, m: Material): Reading[] {
  if (t.made) return [];
  const s = strengths(m),
    out: Reading[] = [];
  if (s && s.at === t.id) {
    const q = s.found,
      w = q.rows.find((r) => r.role === "through"),
      way =
        w ??
        (q.work
          ? (() => {
              const L = q.rows.filter((r) => r.role === "link");
              for (const d of L) {
                const R = routes(L, d.from, d.to)[0];
                if (R) return { from: d.from, to: d.to, via: R };
              }
              return undefined;
            })()
          : undefined),
      mid = (n: string) => (q.proper.includes(n) ? n : low(n));
    out.push({
      set: { src: "strengths" },
      found: q,
      says:
        way && way.via!.length === 1
          ? short14([
              `how ${mid(way.from)} is linked to ${mid(way.to)} through ${mid(way.via![0]!)}, a number on each arrow`,
              `how one thing is linked to another through ${mid(way.via![0]!)}, a number on each arrow`,
            ])
          : `what leads to what among ${q.names.length} things, with the strength of each arrow`,
    });
  }
  const a = amounts(t);
  if (a) out.push({ set: { src: "amounts" }, found: a, says: `how much goes from each of ${a.names.length} to the next, as arrows between boxes` });
  return out;
}
const short14 = (l: string[]): string => l.find((s) => s.split(/\s+/).length <= 14) ?? l.at(-1)!;

/** The numbers as the picture's own rows. */
export function build(form: Form, q: Found, told: Told, t: Table | null, m: Material): Made {
  if (q.ask) return { miss: "the signs don't agree", ask: q.ask };
  const N = q.names,
    dp = Math.min(6, Math.max(...q.rows.map((r) => r.dp), ...q.rows.map((r) => (r.lo === undefined ? 0 : Math.max(places(r.lo), places(r.hi!)))))),
    vias = [...new Set(q.rows.flatMap((r) => (r.via ? [r.via.join(THEN)] : [])))],
    some = (k: "lo" | "p" | "words") => q.rows.some((r) => r[k] !== undefined),
    say = (r: Said) => (r.words && r.words.length <= 150 ? r.words : null);
  const data = {
    rows: q.rows.length,
    cols: [
      groups(
        "role",
        q.rows.map((r) => r.role),
        ["link", "through", "total"],
      ),
      groups(
        "from",
        q.rows.map((r) => r.from),
        N,
      ),
      groups(
        "to",
        q.rows.map((r) => r.to),
        N,
      ),
      ...(vias.length
        ? [
            groups(
              "via",
              q.rows.map((r) => (r.via ? r.via.join(THEN) : null)),
              vias,
            ),
          ]
        : []),
      made(
        "est",
        q.rows.map((r) => r.v),
        dp,
        q.unit,
      ),
      ...(some("lo")
        ? [
            made(
              "low",
              q.rows.map((r) => r.lo ?? null),
              dp,
            ),
            made(
              "high",
              q.rows.map((r) => r.hi ?? null),
              dp,
            ),
          ]
        : []),
      ...(some("p")
        ? [
            made(
              "p",
              q.rows.map((r) => r.p ?? null),
              4,
            ),
          ]
        : []),
      ...(q.rows.some(say) ? [groups("words", q.rows.map(say))] : []),
    ],
  };
  const from =
      q.table && t
        ? t
        : ({
            ...(t ?? {}),
            id: t?.id ?? "T0",
            notes: t?.notes?.filter((n) => !/\bleft out\b/.test(n)) ?? [],
            from: { kind: "typed", file: "" },
          } as unknown as Table),
    names = {
      row: "arrow",
      rows: "arrows",
      name: "Arrow",
      from: "From",
      to: "To",
      via: "Through",
      est: q.coef ? cap(squash(q.own ? "Coefficient" : "Strength")) : q.measure,
      low: "Lowest it could be",
      high: "Highest it could be",
      p: "p",
      role: "Kind",
      words: "In the write-up",
    };
  return finish(
    form,
    {
      t: from,
      data,
      names,
      y: ["est"],
      by: "from",
      set: {
        coef: q.coef,
        own: q.own,
        work: q.work,
        ...(q.sure ? { sure: q.sure } : {}),
        ...(q.n ? { n: q.n, who: q.who ?? "people" } : {}),
        ...(q.proper.length ? { proper: q.proper } : {}),
      },
      notes: [...q.notes, ...(q.full ? [`The numbers are in ${q.full}.`] : [])],
    },
    told,
    text(m),
  );
}
const places = (v: number): number => {
  for (let k = 0; k < 6; k++) if (Math.abs(Math.round(v * 10 ** k) / 10 ** k - v) < 1e-9) return k;
  return 6;
};

/** An answer that typed out two or three of the arrows, where the write-up has them all: the model is drawn, whose numbers they are. */
export function copied(form: Form, p: Copied, paper: Paper): Made | null {
  if (["lines", "cloud", "dates"].includes(p.kind) || (!p.title && !p.rows.length)) return null;
  const s = strengths(paper.m as Material);
  if (!s) return null;
  const q = s.found,
    nums = p.rows.flatMap((r) => r.cells).filter((c): c is NonNullable<typeof c> => !!c);
  if (
    nums.length < 2 ||
    !nums.every((c) =>
      q.rows.some((r) => [r.v, r.lo, r.hi].some((v) => v !== undefined && Math.abs(Math.abs(v) - Math.abs(c.v)) <= 0.5 * 10 ** -c.dp + 1e-9)),
    )
  )
    return null;
  return build(
    form,
    q,
    { title: p.title, strong: p.strong, measure: p.measure, ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) },
    (paper.m.tables as Table[]).find((t) => t.id === s.at) ?? null,
    paper.m as Material,
  );
}
