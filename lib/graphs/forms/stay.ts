import { Clear, clockOf, clockTicks, momentsIn, whoOf } from "./along";
import {
  answers,
  beside,
  cap,
  colOf,
  doubts,
  fine,
  finish,
  fitRows,
  footAxis,
  groups,
  has,
  headed,
  kept,
  leftAxis,
  list,
  low,
  made,
  namer,
  number,
  numbers,
  isPlural,
  plural,
  r1,
  scale,
  set,
  short,
  squash,
  take,
  tickSize,
  titleOf,
  under,
  upright,
  word,
  EDGE,
  LEAD,
} from "./kit";
import { Graph } from "@/components/graphs/draw/scene";
import type { PlotData, Recipe } from "../recipe";
import type { Col } from "../table";
import { aboutThem, asDays, lastDay, takenOut, twoDays, onlyTime, toldEnd } from "./stay-ends";
import type { Copied, Form, Made, Material, Offer, Paper, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * Who is left as time passes. Out of a row for each person (how long, and whether they went or were still there when last seen) the shares are worked out by
 * Kaplan and Meier's way, so that somebody still there counts for as long as they were watched and no longer. Out of a finished table each number is a dot.
 *
 * One group from its own rows is drawn as its people, a line each. Two and more are steps, one line down for each who went and a tick for each still there.
 * `set.at` is the moment the finding is about, `set.unit` what the time is counted in, `set.gone` the word in the column `gone` that says somebody went,
 * `set.did` what they did ("cancelled"), `set.half` that the finding is when half had gone.
 */
type Step = {
  t: number;
  /** The share left from this moment on, out of 100. */ s: number;
  /** Still being followed just before it. */ risk: number;
  gone: number;
  still: number;
  i: number;
};
type Curve = { k: number; name: string; n: number; steps: Step[]; half: number | null; last: number };

const each = (g: Graph) => !!g.col("gone"),
  unitOf = (g: Graph) => set(g, "unit", ""),
  did = (g: Graph) => set<string>(g, "did", "left"),
  nameAt = (g: Graph, k: number) => cap((g.col("name")?.levels?.[k] ?? "").replace(/_/g, " "));
/** Every group's line, worked out from the rows as they stand now. */
function curves(g: Graph): Curve[] {
  const T = g.val("time"),
    N = g.col("name")?.v,
    many = Math.max(1, g.col("name")?.levels?.length ?? 1),
    L = g.val("left"),
    G = g.col("gone"),
    went = G?.levels?.indexOf(set(g, "gone", "")) ?? -1,
    k100 = set(g, "k", 1);
  return Array.from({ length: many }, (_, k): Curve => {
    const rows = T.flatMap((t, i) =>
        t !== null && (!N || N[i] === k) && (G ? G.v![i] !== null && G.v![i] !== undefined : L[i] !== null && L[i] !== undefined) ? [i] : [],
      ).sort((a, b) => T[a]! - T[b]!),
      steps: Step[] = [];
    let s = 100,
      risk = rows.length;
    if (!G) {
      const first = L[rows[0]!] ?? 1;
      for (const i of rows) {
        const v = L[i]!;
        steps.push({ t: T[i]!, s: k100 ? v * k100 : (v / first) * 100, risk: g.val("risk")[i] ?? 0, gone: 0, still: 0, i });
      }
    } else
      for (let a = 0; a < rows.length; ) {
        let b = a,
          d = 0;
        const t = T[rows[a]!]!;
        for (; b < rows.length && T[rows[b]!] === t; b++) if (G.v![rows[b]!] === went) d++;
        s *= 1 - d / risk;
        steps.push({ t, s, risk, gone: d, still: b - a - d, i: rows[a]! });
        risk -= b - a;
        a = b;
      }
    const n = G ? rows.length : k100 ? 0 : (L[rows[0]!] ?? 0);
    return { k, name: nameAt(g, k), n, steps, half: steps.find((q) => q.s <= 50 + 1e-9)?.t ?? null, last: steps.at(-1)?.t ?? 0 };
  }).filter((c) => c.steps.length > 0);
}
/** The share left at a moment, and null past the last person seen: nobody can say what came after. */
const leftAt = (g: Graph, c: Curve, t: number): number | null => {
  if (t > c.last + 1e-9) return null;
  const p = c.steps.filter((q) => q.t <= t + 1e-9).at(-1);
  if (each(g)) return p ? p.s : 100;
  return p && Math.abs(p.t - t) < 1e-6 ? p.s : null;
};
/** The moment the picture reads off: the one the words name, else the last at which every group still has enough people to go by. */
function moment(g: Graph, C: Curve[]): number {
  const at = set(g, "at", -1);
  if (at >= 0 && C.some((c) => leftAt(g, c, at) !== null)) return at;
  if (!each(g)) {
    const all = C[0]!.steps.map((q) => q.t).filter((t) => C.every((c) => leftAt(g, c, t) !== null));
    return all.at(-1) ?? C[0]!.last;
  }
  const end = Math.min(...C.map((c) => c.steps.filter((q) => q.risk >= Math.min(10, c.n / 3)).at(-1)?.t ?? c.last)),
    T = clockTicks(Math.max(...C.map((c) => c.last)), unitOf(g) || undefined, 7),
    step = T[1]?.v ?? 1,
    near = [step, step / 2, step / 3]
      .filter((k) => k >= 1 && !(k % 1))
      .map((k) => Math.floor(end / k + 1e-9) * k)
      .find((v) => v >= end * 0.75 && C.every((c) => (leftAt(g, c, v) ?? 0) < 99.9));
  return near || (end >= 4 ? Math.floor(end) : end);
}
/** Whether the finding is when half had gone: the title given says so, or the one the picture gave itself. */
const byHalf = (g: Graph, C: Curve[]): boolean =>
  C.some((c) => c.half !== null) && (set(g, "half", false) || (set(g, "at", -1) < 0 && /\bhalf\b|\bmedian\b/i.test(titleOf(g))));
/** The groups the title names, the one it names first at the front. */
function leads(g: Graph, C: Curve[]): Curve[] {
  const t = titleOf(g).toLowerCase(),
    want = g.r.strongs ?? [],
    at = (c: Curve) => {
      const w = short(c.name).toLowerCase(),
        i = t.indexOf(w);
      return i >= 0
        ? i
        : Math.min(
            ...w
              .split(/\s+/)
              .filter((x) => x.length > 2 && !C.some((o) => o !== c && o.name.toLowerCase().includes(x)))
              .map((x) => t.indexOf(x))
              .filter((x) => x >= 0),
            999,
          );
    };
  const L = C.filter((c) => want.includes(g.col("name")?.levels?.[c.k] ?? ""));
  return L.sort((a, b) => at(a) - at(b));
}
const when = (g: Graph, t: number, cap1 = false): string => {
    const u = unitOf(g),
      n = number(t, t % 1 ? 1 : 0);
    return u ? `${cap1 ? cap(u) : u} ${n}` : `${low(g.name("time"))} ${n}`;
  },
  pct = (v: number): string => `${number(v, v > 0 && v < 1 ? 1 : 0)}%`;
const few = (c: Curve): number => (c.n >= 20 ? 10 : 0),
  one = (g: Graph): string => {
    const r = g.r.names.row ?? "";
    return /^(?:row|reading|record|name|id|entry|number)?$/i.test(r) ? "one" : low(r);
  },
  all = (g: Graph): string => {
    const r = g.r.names.rows ?? "";
    return /^(?:rows|readings|records|names|ids|entries)?$/i.test(r) ? "" : low(r);
  };

/* ---------------- which tables fit ---------------- */

const EVENT =
  /\b(?:cancel\w*|left|leaver|died|dead|deaths?|deceased|dropp?ed\s?out|drop[\s-]?outs?|churn\w*|fail(?:ed|ure)s?|relapsed?|quit|withdr[ae]wn?|withdrew|event|lapsed|recurr\w*|expired|hatched|germinated|ended|finished|closed|broke\w*|vital|status|outcome|censor\w*|alive|surviv\w*|still\b.*|active|retained|resigned|moved out|gone|stopped|returned|repaid|sold|adopted|rehomed|recovered|healed|discharged)\b/i;
const STILL_HEAD = /\b(?:censor\w*|alive|surviv\w*|still|active|retained|current)\b/i,
  STILL =
    /^(?:still\b.*|active|alive|living|censored|current\w*|ongoing|open|remain\w*|retained|stayed|enrolled|present|survived|not\b.*|in progress|member|employed|working|running)$/i,
  YES = /^(?:yes|y|true|1)$/i,
  NO = /^(?:no|n|false|0)$/i;
const UNITS = "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?|mths?|terms?|years?|yrs?)";
/** How long somebody was followed. "Hours revised" and "days absent" are amounts of something else. */
const HOWLONG = new RegExp(
  `^(?:time|duration|tenure|survival|follow[\\s-]?up|os|pfs|${UNITS})(?:\\s*[(,]?\\s*${UNITS}\\)?)?$|\\b(?:follow(?:ed)?(?:[\\s-]?up)?|tenure|survival|surviv\\w+|lasted|until|to (?:event|death|failure|leaving|exit|relapse|cancel\\w*)|as (?:a )?(?:member|customer)|in (?:study|post|job|service|programme|treatment)|watched|observed|stayed|kept|${UNITS}\\s(?:employed|enrolled|alive|open|trading|active|married|running|to (?:failure|death|relapse|hatch\\w*|germinat\\w*|leaving))|length of (?:stay|service|membership|follow[\\s-]?up)|lifetime)\\b`,
  "i",
);
const LEFT = /\b(?:surviv\w*|still|remain\w*|left|retention|retain\w*|alive|kept|stayed|staying|enrolled|active)\b/i,
  plainHead = (s: string) => squash(s.replace(/_/g, " "));
type Event = { col: Col; gone: string; still: string; did: string };

/** What somebody did who went, out of the column's heading and its own words. */
function didOf(head: string, word1: string): string {
  const w = YES.test(word1) || /^event$/i.test(word1) ? "" : word1.toLowerCase().replace(/_/g, " "),
    h = plainHead(head).toLowerCase(),
    t = w || h;
  if (/\b(?:dead|died|deaths?|deceased)\b/.test(t) || (!w && /\b(?:surviv\w*|alive|vital)\b/.test(h))) return "died";
  if (/\bdrop\w*[\s-]?outs?\b/.test(t)) return "dropped out";
  if (/\bfail/.test(t)) return "failed";
  if (/\brelaps/.test(t)) return "relapsed";
  if (/\bchurn/.test(t)) return "left";
  if (/\bwithdr/.test(t)) return "withdrew";
  if (/\bmoved out\b/.test(t)) return "moved out";
  if (/\bbroke/.test(t)) return "broke";
  if (/\bquit\b/.test(t)) return "quit";
  if (/\bstopped\b/.test(t)) return "stopped";
  if (/\bcancel/.test(t)) return "cancelled";
  const past = /\b([a-z]{3,}ed)\b/.exec(t)?.[1];
  return past && !STILL_HEAD.test(past) ? past : "left";
}
/** The column that says who went and who was still there. It has two answers and no more: with three, "went" would be two different things. */
function eventOf(t: Table, text: string): Event | null {
  for (const c of t.cols) {
    if (c.made || c.type === "date") continue;
    const seen = [
      ...new Set(
        kept(t)
          .filter((i) => has(c, i))
          .map((i) => squash(c.raw[i]!)),
      ),
    ];
    if (seen.length !== 2) continue;
    const head = plainHead(c.name),
      named = EVENT.test(head),
      turn = STILL_HEAD.test(head) && !/\bstatus|vital\b/i.test(head),
      [a, b] = seen as [string, string];
    let gone: string | undefined;
    if (named && ((YES.test(a) && NO.test(b)) || (NO.test(a) && YES.test(b)))) gone = YES.test(a) !== turn ? a : b;
    else if (
      STILL.test(a) !== STILL.test(b) &&
      (named ||
        /^(?:dead|died|deceased|left|cancelled|churned|failed|dropped out|resigned|withdrew|withdrawn|relapsed|quit|event)$/i.test(
          STILL.test(a) ? b : a,
        ))
    )
      gone = STILL.test(a) ? b : a;
    // R's own files have 1 for still there and 2 for dead. Only the write-up can say so.
    else if (named && /^[12]$/.test(a) && /^[12]$/.test(b))
      gone = /\b([12])\s*(?:=|is|means|for|\()\s*(?:the\s)?(?:dead|died|death|event|left|cancelled|failed|dropped)/i.exec(text)?.[1];
    // Any other heading is known by what the write-up says its two answers mean.
    if (!gone) {
      const told = named ? null : toldEnd(c, a, b, text);
      if (told) return { col: c, ...told };
      continue;
    }
    return {
      col: c,
      gone,
      still: gone === a ? b : a,
      did:
        (/^[\d]$/.test(gone) && !turn
          ? new RegExp(
              `\\b${gone}\\s*(?:=|is|was|means|meaning|for)\\s*(?:an? |the )?(?:patient )?(?:had )?((?:relapsed|died|left|failed|cancelled|quit|stopped|withdrew|closed|resigned|recovered|dropped out|moved out)|death|dead|relapse|failure)\\b`,
              "i",
            )
              .exec(text)?.[1]
              ?.toLowerCase()
              .replace(/^dea(?:th|d)$/, "died")
              .replace(/^relapse$/, "relapsed")
              .replace(/^failure$/, "failed")
          : undefined) ?? didOf(turn ? "event" : head, turn ? (/\balive|surviv/i.test(head) ? "died" : "left") : gone),
    };
  }
  return null;
}
/** The groups people can be split by, those the write-up speaks of first. */
function byWhat(t: Table, not: readonly (Col | null | undefined)[], text: string): Col[] {
  const T = text.toLowerCase(),
    said = (c: Col) =>
      (c.levels ?? []).filter((l) => l.length > 1 && T.includes(l.toLowerCase().replace(/_/g, " "))).length / (c.levels?.length || 1);
  return t.cols
    .filter(
      (c) =>
        !c.made &&
        !not.includes(c) &&
        c.type === "group" &&
        c.levels &&
        c.levels.length >= 2 &&
        c.levels.length <= 6 &&
        c.levels.every((_, k) => kept(t).filter((i) => c.lv![i] === k).length >= 4),
    )
    .sort((a, b) => said(b) - said(a));
}
const JOIN =
    /\b(?:join\w*|start\w*|began|from|moved in|admi\w+|enrol\w*|opened|signed|planted|hired|fitted|installed|first|entry|entered|registered|bought|on\s?set)\b/i,
  GO =
    /\b(?:left|leav\w*|end\w*|to|until|moved out|died|death|cancel\w*|closed|discharg\w*|exit\w*|withdr\w*|fail\w*|finish\w*|last|stopped|removed|resign\w*)\b/i;
/** Plus signs and "over" in a column of times say that somebody was still there: "30+". */
const PLUS = /^\s*(?:>|over\s|more than\s)?\s*[\d.,]+\s*\+\s*$|^\s*>\s*[\d.,]+\s*$/i;

function people(t: Table, m: Material): Offer[] {
  const text = aboutThem(m.wrote ?? m.text, t),
    ev = eventOf(t, text),
    nums = numbers(t, 8).filter((c) => c !== ev?.col && kept(t).every((i) => !has(c, i) || c.num![i]! >= 0)),
    time =
      nums
        .filter((c) => HOWLONG.test(plainHead(c.name)))
        .sort((a, b) => Number(/follow|surviv|tenure/i.test(b.name)) - Number(/follow|surviv|tenure/i.test(a.name)))[0] ??
      (ev && onlyTime(nums, text)),
    who = namer(t);
  const offer = (parts: Record<string, string>, unit: string | undefined, by: Col | undefined, more: Record<string, string>): Offer => ({
    form: "stay",
    table: t.id,
    parts: { ...(by ? { name: by.name } : {}), ...parts, ...(who && who !== by ? { who: who.name } : {}) },
    set: { ...(unit ? { unit } : {}), ...more },
    says: `who was left, ${unit ? `${unit} by ${unit}` : "as time passed"}${by ? `, a line for each ${low(plainHead(by.name))}` : ", everybody together as one line"}`,
  });
  const both = (make: (by?: Col) => Offer, not: (Col | null | undefined)[]): Offer[] => {
    const by = byWhat(t, [...not, who], text).slice(0, 2);
    return [...by.map((b) => make(b)), make()];
  };
  if (time && ev) {
    const went = kept(t).filter((i) => has(time, i) && squash(ev.col.raw[i] ?? "") === ev.gone).length,
      unit = clockOf(plainHead(time.name), time.unit) ?? clockOf(/\b(days|weeks|months|years|hours)\b/i.exec(text)?.[0] ?? "");
    return went < 3 ? [] : both((by) => offer({ time: time.name, gone: ev.col.name }, unit, by, { gone: ev.gone, did: ev.did }), [time, ev.col]);
  }
  // Everybody went, or a "+" says who hadn't.
  const lasted =
    numbers(t, 8).find((c) => c.raw.some((r) => PLUS.test(r))) ??
    numbers(t, 8).find((c) =>
      /\b(?:lasted|survived|survival|lifetime|(?:time|hours|days|weeks|months|years|cycles) to (?:failure|death|event|relapse|hatch\w*|germinat\w*))\b/i.test(
        plainHead(c.name),
      ),
    );
  if (lasted && clockOf(plainHead(lasted.name), lasted.unit) && kept(t).every((i) => !has(lasted, i) || lasted.num![i]! >= 0))
    return both(
      (by) =>
        offer({ time: lasted.name }, clockOf(plainHead(lasted.name), lasted.unit), by, {
          did: /surviv|death/i.test(lasted.name) ? "died" : /fail/i.test(lasted.name) ? "failed" : "stopped",
          plus: "yes",
        }),
      [lasted],
    );
  const days = t.cols.filter((c) => !c.made && c.type === "date" && c.grain !== "year"),
    open = headed(days, JOIN),
    shut = headed(days, GO, [open]),
    // Two dates under other headings are known by what the write-up says of them.
    by1 = open && shut ? null : twoDays(t, text),
    from = by1?.from ?? open,
    to = by1?.to ?? shut;
  if (
    from &&
    to &&
    from.gaps < t.n * 0.2 &&
    to.gaps > 0 &&
    t.n - to.gaps >= 3 &&
    t.n >= 8 &&
    kept(t).every((i) => !has(from, i) || !has(to, i) || to.num![i]! >= from.num![i]!)
  ) {
    const long = Math.max(
        ...kept(t)
          .filter((i) => has(from, i) && has(to, i))
          .map((i) => to.num![i]! - from.num![i]!),
      ),
      said = ["day", "week", "month", "year"].filter((u) => momentsIn(text, u).length && new RegExp(`\\b${u}s?\\b`, "i").test(text)),
      // "Out" over the day a cutting was found dead: a blank means that it was "still alive", so the others died.
      did = by1 && /\bstill alive\b/i.test(text) && didOf(to.name, "") === "left" ? "died" : didOf(to.name, ""),
      fit = long <= 90 ? "day" : long <= 800 ? "week" : "month",
      unit = said.includes(fit) ? fit : (said.find((u) => u !== "year" && long / (u === "day" ? 1 : u === "week" ? 7 : 30) >= 6) ?? fit);
    return both((by) => offer({ from: from.name, to: to.name }, unit, by, { did }), [from, to]);
  }
  return [];
}
/** The write-up speaks of people or things that were still there, in words that are about nothing else. */
const ALIVE = /\b(?:alive|surviv\w+|still (?:there|enrolled|a member|members|in (?:post|the study)|using|working)|dropped out|retention|died)\b/i;
/** An answer about two offers calls its rows offers. The file's own rows are who took them, so they go by the heading of their own code: "Member ID" is a member. */
const peopleOf = (t: Table, group: string | undefined, told: Told): Partial<Told> => {
  const last = (q: string) => low(q).replace(/s$/, "").split(/\s+/).at(-1)!;
  if (!group || !told.rowIs || last(told.rowIs) !== last(plainHead(group))) return {};
  const id = t.cols
      .map((c) => /^([a-z][a-z ]*?)[\s_-]*(?:id|no|number|ref|code)$/i.exec(plainHead(c.name).trim())?.[1])
      .find((w) => w && last(w) !== last(group)),
    one1 = id ? low(id) : t.rowName && last(t.rowName) !== last(group) ? t.rowName : "row";
  return { rowIs: one1, rowsAre: plural(one1, 2) };
};
/** What those who are left still are, where the headings or the write-up say it. */
const stillOf = (t: string): { still?: string } => {
  const w = /\b(?:alive|surviv\w*)\b/i.test(t) ? "alive" : /\benrolled\b/i.test(t) ? "enrolled" : /\bemployed\b/i.test(t) ? "employed" : "";
  return w ? { still: `still ${w}` } : {};
};
const falls = (v: (number | null)[]): boolean => {
  const q = v.filter((x): x is number => x !== null);
  return q.length >= 4 && q.every((x, i) => !i || x <= q[i - 1]! + 1e-9) && q.at(-1)! < q[0]!;
};
const real = (c: Col, rows: readonly number[]) => rows.map((i) => (has(c, i) ? c.num![i]! : null));
/** "Month 3", "Week 0", "12 weeks" and "Day 7" as columns: a table of cohorts. */
const headMoment = (s: string): { t: number; unit: string } | null => {
  const m = new RegExp(`^(${UNITS})\\s*(\\d+)$|^(\\d+)\\s*(${UNITS})$`, "i").exec(plainHead(s));
  const u = m && clockOf(m[1] ?? m[4]!);
  return m && u ? { t: Number(m[2] ?? m[3]), unit: u } : null;
};
/** A finished table of how many were left: a column for each group, a row for each with its group beside it, or a row for each group with the times along the top. */
function finished(t: Table, m: Material): Offer[] {
  const rows = kept(t),
    words = `${t.caption ?? ""} ${(t.over ?? []).join(" ")} ${t.from.file.replace(/[_.-]/g, " ")} ${t.from.part ?? ""}`,
    nums = numbers(t, 3),
    said = (c: Col) => LEFT.test(plainHead(c.name));
  const k = (v: (number | null)[], unit?: string): number | null => {
    const q = v.filter((x): x is number => x !== null),
      f = Math.max(...q);
    return unit === "%" && f <= 100 ? 1 : f <= 1 ? 100 : Math.abs(q[0]! - 100) < 1e-9 ? 1 : q.every((x) => Number.isInteger(x)) ? 0 : null;
  };
  const down = (v: (number | null)[]) => {
      const q = v.filter((x): x is number => x !== null);
      return q.length > 0 && q.every((x, i) => !i || x <= q[i - 1]! + 1e-9);
    },
    top = numbers(t, 1)
      .map((c) => ({ c, m: headMoment(c.name) }))
      .filter((x) => x.m),
    across = (i: number) => top.map((x) => (has(x.c, i) ? x.c.num![i]! : null)),
    name = namer(t) ?? t.cols.find((c) => !c.made && c.raw.length === t.n && new Set(c.raw).size === t.n && !top.some((x) => x.c === c)) ?? null;
  if (
    top.length >= 4 &&
    name &&
    rows.length <= 12 &&
    new Set(top.map((x) => x.m!.unit)).size === 1 &&
    (LEFT.test(words) || /\b(?:cohorts?|churn)\b/i.test(`${words} ${name.name}`)) &&
    rows.some((i) => falls(across(i))) &&
    rows.every((i) => (across(i).filter((x) => x !== null).length < 4 ? down(across(i)) : falls(across(i))))
  ) {
    const K = k(
      rows.map((i) => top[0]!.c.num![i]!),
      top[0]!.c.unit,
    );
    if (K !== null)
      return [
        {
          form: "stay",
          table: t.id,
          parts: { name: name.name },
          set: { unit: top[0]!.m!.unit, k: K, across: top.map((x) => x.c.name) },
          says: `the share left, ${top[0]!.m!.unit} by ${top[0]!.m!.unit}, for each ${low(plainHead(name.name))}`,
        },
      ];
  }
  const time =
    nums.find((c) => HOWLONG.test(plainHead(c.name)) && rows.every((i) => has(c, i) && c.num![i]! >= 0)) ??
    t.cols.find((c) => !c.made && c.type === "order" && !!c.num && rows.every((i) => has(c, i)) && HOWLONG.test(plainHead(c.name)));
  if (!time) return [];
  const risk = nums.find((c) => /\b(?:at[\s_-]?risk|n[\s._]?risk)\b/i.test(c.name)),
    rest = nums.filter(
      (c) => c !== time && c !== risk && !/\b(?:lower|upper|low|high|lcl|ucl|se|std|error|ci|events?|died|censored)\b/i.test(plainHead(c.name)),
    ),
    unit = clockOf(plainHead(time.name), time.unit),
    set1 = (K: number) => ({ ...(unit ? { unit } : {}), k: K });
  const by = t.cols.find(
    (c) =>
      !c.made &&
      c.type === "group" &&
      c.levels &&
      c.levels.length >= 2 &&
      c.levels.length <= 8 &&
      c.levels.every((_, q) => {
        const r = rows.filter((i) => c.lv![i] === q);
        return new Set(r.map((i) => time.num![i])).size === r.length && r.length >= 3;
      }),
  );
  const inOrder = (r: number[]) => [...r].sort((a, b) => time.num![a]! - time.num![b]!),
    says = (n: string) => `the share left, ${unit ? `${unit} by ${unit}` : "as time passed"}, ${n}`;
  if (by) {
    const v = rest.find(
      (c) => (said(c) || LEFT.test(words)) && by.levels!.every((_, q) => falls(real(c, inOrder(rows.filter((i) => by.lv![i] === q))))),
    );
    const K = v && k(real(v, inOrder(rows)), v.unit);
    return v && K !== null && K !== undefined
      ? [
          {
            form: "stay",
            table: t.id,
            parts: { name: by.name, time: time.name, left: v.name, ...(risk ? { risk: risk.name } : {}) },
            set: { ...set1(K), ...stillOf(`${plainHead(v.name)} ${words}`) },
            says: says(`for each ${low(plainHead(by.name))}`),
          },
        ]
      : [];
  }
  if (rows.length < 4 || new Set(rows.map((i) => time.num![i])).size !== rows.length) return [];
  const r = inOrder(rows),
    sink = rest.filter((c) => falls(real(c, r))),
    told =
      time.num![r[0]!] === 0 &&
      sink.length === rest.length &&
      !sink.some((c) => c.unit && c.unit !== "%") &&
      new Set(sink.map((c) => c.num![r[0]!])).size === 1 &&
      ALIVE.test(m.wrote ?? m.text),
    ours = sink.some(said) && !LEFT.test(words) ? sink.filter(said) : LEFT.test(words) || told ? sink : [],
    Ks = ours.map((c) => k(real(c, r), c.unit));
  if (!ours.length || ours.length > 8 || Ks.some((x) => x === null || x !== Ks[0])) return [];
  const how = `${ours.map((c) => plainHead(c.name)).join(" ")} ${words} ${told ? (m.wrote ?? m.text) : ""}`,
    still = stillOf(how);
  return ours.length === 1
    ? [
        {
          form: "stay",
          table: t.id,
          parts: { time: time.name, left: ours[0]!.name, ...(risk ? { risk: risk.name } : {}) },
          set: { ...set1(Ks[0]!), ...still },
          says: says("a dot for each count"),
        },
      ]
    : [
        {
          form: "stay",
          table: t.id,
          parts: { time: time.name },
          set: { ...set1(Ks[0]!), ...still, cols: ours.map((c) => c.name) },
          says: says(`for ${ours.length} groups`),
        },
      ];
}

/* ---------------- taking the rows ---------------- */

const dayIn = (text: string): number | null => {
  const M = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec",
    m = new RegExp(
      `\\b(?:list|data|file|export|register|record)s?\\b[^.]{0,60}?\\b(\\d{1,2})(?:st|nd|rd|th)? (${M})[a-z]* (\\d{4})\\b|\\b(?:as of|up to|as at) (\\d{1,2})(?:st|nd|rd|th)? (${M})[a-z]* (\\d{4})\\b`,
      "i",
    ).exec(text);
  if (!m) return null;
  const [d, mo, y] = m[1] ? [m[1], m[2], m[3]] : [m[4], m[5], m[6]];
  return Date.UTC(Number(y), M.split("|").indexOf(mo!.toLowerCase().slice(0, 3)), Number(d)) / 864e5;
};
/** "Make A still lit" and "Make B still lit" are make A and make B: the words every heading ends with say what was counted, not whose it is. */
function apart1(names: string[]): string[] {
  const W = names.map((n) => n.split(" "));
  let k = 0;
  while (names.length > 1 && W.every((w) => w.length > k + 1 && w.at(-1 - k)!.toLowerCase() === W[0]!.at(-1 - k)!.toLowerCase())) k++;
  const out = W.map((w) => w.slice(0, w.length - k).join(" "));
  // "No reminder" without its last word is "No", which names nothing.
  return k &&
    new Set(out).size === out.length &&
    !out.some((o) =>
      /^(?:no|non|not|with|without|any|other|the|an?|on|in|at|under|over|by|after|before|below|above|aged|first|second|third|last)$/i.test(o),
    )
    ? out
    : names;
}
/** The moment the words are about: the first the title names, then the note's, then the one in the write-up whose numbers are the picture's own. */
function chosen(told: Told, text: string, unit: string, bare: Graph): { at?: number; half?: boolean } {
  const C = curves(bare),
    end = Math.max(...C.map((c) => c.last)),
    ok = (t: number) => t > 0 && t <= end + 1e-9 && C.some((c) => leftAt(bare, c, t) !== null),
    halves = (s: string) => /\bhalf\b|\bmedian\b/i.test(s),
    T = momentsIn(told.title, unit).filter(ok);
  if (T.length) return { at: T[0]!, ...(halves(told.title) && C.some((c) => c.half === T[0]) ? { half: true } : {}) };
  if (halves(told.title) && C.some((c) => c.half !== null)) return { half: true };
  const n = momentsIn(told.note?.text ?? "", unit).filter(ok);
  if (n.length) return { at: n[0]! };
  const shares = [...text.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|per ?cent)/g)].map((m) => Number(m[1])),
    scored = [...new Set(momentsIn(text, unit).filter(ok))]
      .map((t) => ({
        t,
        n: C.filter((c) => {
          const s = leftAt(bare, c, t);
          return s !== null && shares.some((q) => Math.abs(q - s) <= 0.51 || Math.abs(100 - q - s) <= 0.51);
        }).length,
      }))
      .sort((a, b) => b.n - a.n);
  return scored[0]?.n ? { at: scored[0].t } : {};
}
function start(o: Offer, told: Told, m: Material): Made {
  const t = m.tables.find((q) => q.id === o.table);
  if (!t) return { miss: "no such table" };
  told = { ...told, ...peopleOf(t, o.parts.name, told) };
  const text = m.wrote ?? m.text,
    S = { ...o.set } as Record<string, string | number | boolean | string[] | number[]>,
    P = o.parts,
    all0 = kept(t),
    notes: string[] = [],
    unit = String(S.unit ?? ""),
    rowIs = told.rowIs || t.rowName || "row";
  let data: PlotData;
  const name = P.name ? colOf(t, P.name)! : null,
    lost = (n: number, why: string) => {
      if (n)
        notes.push(
          `${n} ${plural(/^(?:reading|row)$/i.test(rowIs) ? "row" : low(rowIs), n)} ${n > 1 ? "have" : "has"} no ${why}, so ${n > 1 ? "they aren't" : "it isn't"} drawn.`,
        );
    };
  if (P.gone || S.plus || P.to) {
    const time = P.time ? colOf(t, P.time)! : null,
      ev = P.gone ? colOf(t, P.gone)! : null,
      from = P.from ? colOf(t, P.from)! : null,
      to = P.to && from ? asDays(colOf(t, P.to)!, from, t) : null,
      timed = time ?? from!,
      rows = all0.filter((i) => has(timed, i) && (!name || has(name, i)) && (!ev || has(ev, i)));
    lost(all0.filter((i) => !has(timed, i)).length, low(plainHead(timed.name)));
    if (ev) lost(all0.filter((i) => has(timed, i) && !has(ev, i)).length, "word on whether they had gone");
    if (name) lost(all0.filter((i) => has(timed, i) && (!ev || has(ev, i)) && !has(name, i)).length, low(plainHead(name.name)));
    const keep = { ...(name ? { name: name.name } : {}), ...(P.who && rows.length <= 400 ? { who: P.who } : {}) };
    data = take(t, keep, rows);
    if (time) {
      data.cols.push(...take(t, { time: time.name }, rows).cols);
      data.cols.push(
        groups(
          "gone",
          rows.map((i) => (ev ? squash(ev.raw[i]!) : PLUS.test(time.raw[i]!) ? "Still going" : "Yes")),
        ),
      );
      if (!ev) S.gone = "Yes";
    } else {
      const out = takenOut(t, to!),
        seen = dayIn(text) ?? lastDay(text, from!, t),
        days = t.cols.filter((c) => c.type === "date" && !c.made).flatMap((c) => all0.filter((i) => has(c, i)).map((i) => c.num![i]!)),
        late = Math.max(...days),
        end = seen !== null && seen >= late ? seen : late,
        size = unit === "week" ? 7 : unit === "month" ? 30.4375 : unit === "year" ? 365.25 : 1;
      data.cols.push(
        made(
          "time",
          rows.map((i) => ((has(to!, i) ? to!.num![i]! : end) - from!.num![i]!) / size),
          size > 1 ? 1 : 0,
        ),
        groups(
          "gone",
          rows.map((i) => (has(to!, i) && !out.has(i) ? "Yes" : "Still there")),
        ),
      );
      S.gone = "Yes";
      const early = rows.filter((i) => out.has(i)).length;
      if (early)
        notes.push(
          `${early} ${early > 1 ? "were" : "was"} taken out before the end, as the file\u2019s remarks say, and ${early > 1 ? "count" : "counts"} as still there until that day.`,
        );
      notes.push(
        `Those with no ${low(plainHead(to!.name))} count as still there on ${new Date(end * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}, ${end === seen ? (dayIn(text) === null ? "the last day anybody looked" : "when the list was made") : "the last date in the file"}.`,
      );
    }
  } else if (S.across) {
    const heads = S.across as string[],
      at = heads.map((h) => headMoment(h)!.t),
      cs = heads.map((h) => colOf(t, h)!),
      cells = all0.flatMap((i) => cs.flatMap((c, j) => (has(c, i) ? [{ i, j, v: c.num![i]! }] : [])));
    delete S.across;
    const words = all0.map((i) => squash(name!.raw[i]!));
    data = {
      rows: cells.length,
      cols: [
        groups(
          "name",
          cells.map((c) => words[all0.indexOf(c.i)]!),
          words,
        ),
        made(
          "time",
          cells.map((c) => at[c.j]!),
        ),
        made(
          "left",
          cells.map((c) => c.v),
          Math.max(...cs.map((c) => c.dp)),
          cs[0]!.unit,
        ),
      ],
    };
  } else if (S.cols) {
    const cs = (S.cols as string[]).map((c) => colOf(t, c)!),
      time = colOf(t, P.time)!,
      cells = cs.flatMap((c, j) => all0.filter((i) => has(c, i)).map((i) => ({ i, j })));
    delete S.cols;
    const words = apart1(cs.map((c) => cap(squash(plainHead(c.name).replace(/\s*[([][^)\]]*[)\]]\s*$/, "")))));
    data = {
      rows: cells.length,
      cols: [
        groups(
          "name",
          cells.map((c) => words[c.j]!),
          words,
        ),
        made(
          "time",
          cells.map((c) => time.num![c.i]!),
          time.dp,
        ),
        made(
          "left",
          cells.map((c) => cs[c.j]!.num![c.i]!),
          Math.max(...cs.map((c) => c.dp)),
          cs[0]!.unit,
        ),
      ],
    };
  } else
    data = take(
      t,
      P,
      all0.filter((i) => has(colOf(t, P.time)!, i) && has(colOf(t, P.left)!, i)),
    );
  const T = data.cols.find((c) => c.name === "time")!;
  delete T.unit;
  const names: Record<string, string> = {
    time: axisName(P.time ? plainHead(P.time) : "", unit, P.from ? plainHead(P.from) : ""),
    row: told.rowIs || t.rowName || "row",
    rows: told.rowsAre || plural(told.rowIs || t.rowName || "row", 2),
    gone: cap(String(S.did ?? "Left")),
    left: told.measure?.split(",")[0] || (P.left ? cap(plainHead(P.left).replace(/\s*\([^)]*\)$/, "")) : "Share left"),
    ...(P.name ? { name: cap(plainHead(P.name)) } : {}),
    ...(P.who ? { who: cap(plainHead(P.who)) } : {}),
    ...(P.risk ? { risk: "Still followed" } : {}),
  };
  const bare = new Graph({ form: "stay", set: S, names, title: "", facts: [], stated: [], y: ["time"] } as unknown as Recipe, data),
    q = chosen(told, text, unit, bare);
  if (q.at !== undefined) S.at = q.at;
  if (q.half) S.half = true;
  if (/\bhalf\b|\bmedian\b/i.test(text) && unit) {
    const M = momentsIn(text, unit);
    if (curves(bare).some((c) => c.half !== null && M.some((v) => Math.abs(v - c.half!) < 0.51))) S.halfSaid = true;
  }
  return finish(stay, { t, data, names, set: S, notes, y: ["time"] }, told, text);
}
function axisName(head: string, unit: string, from: string): string {
  const u = unit ? plural(cap(unit), 2) : "";
  // "On" over the first of two dates says nothing to a reader.
  if (from && !/\w{4}/.test(from)) return `${u} from the start`;
  if (from) {
    const f = low(from).replace(/\s*date$/, ""),
      ing = /^(moved|joined|started|opened|signed|planted|entered|enrolled|registered)\b(.*)$/.exec(f);
    return `${u} after ${ing ? `${ing[1]!.replace(/pp?ed$/, "p").replace(/ed$/, "")}ing${ing[2]}` : f}`;
  }
  const h = cap(
    head
      .replace(/\s*[([][^)\]]*[)\]]\s*$/, "")
      .replace(/\b(?:hrs?|wks?|mths?|yrs?|mins?|secs?)\b/gi, (w) => (u && clockOf(w, undefined) === unit ? low(u) : w)),
  );
  return !u || new RegExp(`\\b${unit}`, "i").test(h) ? h : !h || /^(?:time|duration)$/i.test(h) ? u : `${h}, ${low(u)}`;
}

/* ---------------- drawing ---------------- */

type Frame = { x: (t: number) => number; y: (s: number) => number; left: number; right: number; top: number; foot: number; max: number };
const TICK = 8;
/** The height a name stands at: its line's end, or the end of the solid part where the broken one drops at the very edge. */
const level1 = (c: Curve, f: Frame): number => {
  const i = c.steps.findIndex((q) => q.risk < few(c) && q.gone);
  return i > 0 && f.x(c.steps[i]!.t) > f.right - 20 ? c.steps[i - 1]!.s : c.steps.at(-1)!.s;
};
/** One group's line: level until somebody goes, then down. Past the point where few are left to go by it is thin and broken. A finished table's counts are joined straight, since nobody knows when in between they went. */
function paths(g: Graph, c: Curve, f: Frame): { main: string; tail: string; from?: Step; segs: [number, number, number, number][] } {
  const segs: [number, number, number, number][] = [];
  if (!each(g)) {
    const p = c.steps.map((q) => [f.x(q.t), f.y(q.s)] as const);
    p.forEach((q, i) => {
      if (i) segs.push([p[i - 1]![0], p[i - 1]![1], q[0], q[1]]);
    });
    return { main: p.map(([a, b], i) => `${i ? "L" : "M"}${r1(a)} ${r1(b)}`).join(""), tail: "", segs };
  }
  let main = `M${r1(f.x(0))} ${r1(f.y(100))}`,
    tail = "",
    px = f.x(0),
    py = f.y(100),
    from: Step | undefined;
  const lim = few(c);
  for (const q of c.steps) {
    const X = f.x(q.t),
      Y = f.y(q.s);
    if (!from && q.risk < lim && q.gone) {
      from = q;
    }
    const cut = !!from && lim > 0;
    if (cut && !tail) {
      main += `H${r1(X)}`;
      tail = `M${r1(X)} ${r1(py)}`;
      segs.push([px, py, X, py]);
      px = X;
    }
    if (X > px) segs.push([px, py, X, py]);
    if (Math.abs(Y - py) > 0.05) segs.push([X, py, X, Y]);
    const d = `${X > px ? `H${r1(X)}` : ""}${Math.abs(Y - py) > 0.05 ? `V${r1(Y)}` : ""}`;
    if (cut) tail += d;
    else main += d;
    px = X;
    py = Y;
  }
  return { main, tail, ...(from ? { from } : {}), segs };
}
const ticksUp = (c: Curve, f: Frame, tall: number): { d: string; at: [number, number][] } => {
  let last = -9;
  const at: [number, number][] = [],
    D = c.steps
      .filter((q) => q.still)
      .flatMap((q) => {
        const X = f.x(q.t);
        if (X - last < 1.7) return [];
        last = X;
        at.push([X, f.y(q.s)]);
        return [`M${r1(X)} ${r1(f.y(q.s) - 2)}v${-tall}`];
      });
  return { d: D.join(""), at };
};
/** With one group, every person's own line: those who went end on the curve, in the order they went, and those still there lie under it with a tick at the last sight of them. */
function lives(c: Curve, f: Frame): { went: string; still: string; ends: string } {
  // Kaplan and Meier hand the share of somebody last seen to those who were watched for longer, so their lines stand in the same order: after each fall, as many as the fall was wide.
  let went = "",
    still = "",
    ends = "";
  const n = c.n,
    wait: number[] = [];
  let row = 0;
  const at = (): number => f.y(100 * (1 - (row++ + 0.5) / n)),
    x0 = r1(f.x(0)),
    seen = (t: number) => {
      const y = r1(at());
      still += `M${x0} ${y}H${r1(f.x(t))}`;
      ends += `M${r1(f.x(t))} ${r1(Number(y) - 2.6)}v5.2`;
    };
  for (const q of c.steps) {
    const to = Math.round((n * (100 - q.s)) / 100);
    for (let j = 0; j < q.gone; j++) {
      const more = Math.min(wait.length, Math.max(0, Math.round((to - row - (q.gone - j)) / (q.gone - j))));
      for (let k = 0; k < more; k++) seen(wait.shift()!);
      went += `M${x0} ${r1(at())}H${r1(f.x(q.t))}`;
    }
    for (let j = 0; j < q.still; j++) wait.push(q.t);
  }
  while (wait.length) seen(wait.shift()!);
  return { went, still, ends };
}
/** With many still there the lines would stop well short of the curve and say nothing: then it is steps and ticks, as for two groups. */
const dense = (g: Graph, C: Curve[], tall: number): boolean =>
  each(g) && C.length === 1 && C[0]!.n <= tall / 1.9 && C[0]!.n >= 8 && sum(C, "still") <= C[0]!.n / 4;
/** The dot at the moment the finding names, and the share there. */
type Read = { c: Curve; s: number; x: number; y: number };

function draw(s: Scene, g: Graph): void {
  const C = curves(g),
    hot = leads(g, C),
    z = s.tag,
    Z = tickSize(s),
    half = byHalf(g, C),
    big = s.phone ? 23 : 28,
    max = Math.max(...C.map((c) => c.last)),
    lowest = Math.min(...C.flatMap((c) => c.steps.map((q) => q.s))),
    base = lowest > 70 ? Math.max(0, Math.floor((lowest - (100 - lowest) * 0.35) / 10) * 10) : 0,
    high = Math.max(100, ...C.flatMap((c) => c.steps.map((q) => q.s)));
  const front = hot[0] ?? (C.length === 1 ? C[0]! : undefined),
    at = half && set(g, "at", -1) < 0 ? (front?.half ?? C.find((c) => c.half !== null)?.half ?? moment(g, C)) : moment(g, C),
    main = (c: Curve) => c === front,
    shade = (c: Curve): Exclude<Shade, "ink"> => (main(c) ? "strong" : !hot.length || hot.includes(c) || C.length === 2 ? "soft" : "quiet");
  const label = (c: Curve) => (g.brief ? short(c.name) : c.name),
    named = C.length > 6 ? C.filter((c) => hot.includes(c) || c === front) : C,
    atEnd = !s.phone && C.length > 1,
    nameW =
      atEnd && s.words
        ? Math.min(168, Math.max(...named.map((c) => Math.max(...fitRows(s, label(c), 160, "b", 3).map((t) => s.m(t, z, "b")))))) + 12
        : 0;
  const tall = s.phone ? 290 : 320,
    top = Z * LEAD + 14,
    foot = top + tall,
    left = Math.ceil(s.m("100%", Z, "r")) + 10,
    right = s.w - EDGE - nameW - (nameW ? 0 : 2),
    f: Frame = { x: scale(0, max, left, right), y: scale(base, high, foot, top), left, right, top, foot, max };
  if (s.words) s.write("ground", [{ text: `${cap(stillWord(g))}`, size: Z, tone: "muted" }], 0, 0, "start");
  leftAxis(
    s,
    scale(base, high, foot, top),
    (base ? [base, 100] : [0, 50, 100]).map((v) => ({ v, text: `${v}%` })),
    left,
    right,
    "",
    0,
    { grid: true },
  );
  const field = dense(g, C, tall),
    clear = new Clear(s, { x: left + 2, y: 0, w: (atEnd && s.words ? right + 8 : s.w - EDGE) - left - 2, h: foot - 2 }),
    P = new Map(C.map((c) => [c, paths(g, c, f)]));
  for (const c of C)
    for (const q of P.get(c)!.segs) {
      if (Math.abs(q[1] - q[3]) > 1 && Math.abs(q[0] - q[2]) > 1) {
        const n = Math.ceil(Math.abs(q[0] - q[2]) / 8);
        for (let i = 0; i < n; i++) {
          const a = (k: number) => [q[0] + ((q[2] - q[0]) * k) / n, q[1] + ((q[3] - q[1]) * k) / n] as const,
            [A, B] = [a(i), a(i + 1)];
          clear.bar(A[0], A[1], B[0], B[1]);
        }
      } else clear.bar(...q);
    }
  if (field) {
    for (const q of P.get(C[0]!)!.segs) if (q[1] === q[3]) clear.bar(q[0], q[1], q[2], foot, 0);
    const L = lives(C[0]!, f);
    s.add("marks", `<path class="gx-l gx-fine gx-s-soft" style="--w:${r1(Math.min(1.5, (tall / C[0]!.n) * 0.5))}px" d="${L.went}${L.still}"/>`);
    if (L.ends) s.add("marks", `<path class="gx-l gx-fine gx-s-strong" style="--w:1.3px" d="${L.ends}"/>`);
  }
  for (const c of [...C].sort((a, b) => Number(main(a)) - Number(main(b)))) {
    const p = P.get(c)!,
      on = main(c),
      layer = on ? ("finding" as const) : ("marks" as const),
      sh = shade(c),
      t = field ? { d: "", at: [] } : ticksUp(c, f, TICK);
    if (on) s.line("marks", p.main, "gx-run gx-s-soft gx-till-finding");
    if (on) fine(s, layer, sh, p.main, s.phone ? 2.4 : 2.7);
    else s.line(layer, p.main, `gx-run gx-s-${sh}`);
    if (p.tail) s.line(layer, p.tail, `gx-run gx-s-${sh} gx-gap`);
    if (t.d) {
      s.add(layer, `<path class="gx-l gx-fine gx-s-${sh}" style="--w:1.2px" d="${t.d}"/>`);
      for (const [a, b] of t.at) clear.bar(a, b - TICK - 2, a, b, 1);
    }
    if (!each(g))
      s.marks(
        layer,
        sh,
        c.steps.map((q): [number, number] => [f.x(q.t), f.y(q.s)]),
        on ? 3.6 : 3,
        { halo: true },
      );
  }
  const X = f.x(at),
    read: Read[] = C.flatMap((c) => {
      const v = leftAt(g, c, at);
      return v === null ? [] : [{ c, s: v, x: X, y: f.y(v) }];
    }),
    loud = read.filter((r) => r.c === front || hot.includes(r.c) || C.length <= 2).sort((a, b) => b.s - a.s),
    quiet = read.filter((r) => !loud.includes(r));
  for (const r of loud) {
    clear.bar(X - 6, r.y - 6, X + 6, r.y + 6, 1);
    s.marks(r.c === front ? "finding" : front ? "guides>finding" : "guides", shade(r.c), [[X, r.y]], r.c === front ? 6 : 5.2, {
      halo: true,
      sole: true,
    });
  }
  // The moment itself is said at the head of its line, and the numbers stand off the lines on the side with air.
  const head = [{ text: when(g, at, true), tone: "muted" as const }],
    hw = s.size(head).w / 2;
  if (s.words && !(half && front?.half === at))
    s.write("guides", head, Math.max(Math.max(left, s.m(cap(stillWord(g)), Z, "r") + 14) + hw, Math.min(s.w - EDGE - hw, X)), 0, "middle", {
      halo: true,
    });
  loud.forEach((r, i) => {
    const under1 =
        i > 0 ||
        (C.length > 2 && C.filter((c) => c !== r.c && (c.steps.filter((q) => q.t <= at + 1e-9).at(-1)?.s ?? 100) > r.s).length > (C.length - 1) / 2),
      only = half && r.c.half === at,
      lines = only
        ? [
            { text: unitOf(g) ? `${number(at, 0)} ${plural(unitOf(g), at)}` : number(at, 0), size: big, weight: "f" as const },
            { text: "half had gone" },
          ]
        : [
            {
              text: pct(r.s),
              size: r.c === front || C.length === 2 ? big : big - 5,
              weight: "f" as const,
              tone: r.c === front ? ("ink" as const) : ("muted" as const),
            },
          ],
      up = [11, 17, 26, 38, 54].flatMap((d) => [
        { x: X + d, y: r.y - 7, ay: 1 as const },
        { x: X + d, y: r.y - d, ay: 1 as const },
      ]),
      dn = [11, 17, 26, 40, 56].flatMap((d) => [
        { x: X - d, y: r.y + 6, ax: 1 as const },
        { x: X - 11, y: r.y + d, ax: 1 as const },
        { x: X + 11, y: r.y + d },
      ]),
      room = X > right - s.size(lines).w - 14;
    const spots = under1
        ? [...dn, ...up]
        : room
          ? [...up.map((p) => ({ x: X - (p.x - X), y: p.y, ax: 1 as const, ay: 1 as const })), ...up, ...dn]
          : [...up, ...dn],
      layer =
        r.c === front
          ? ("finding" as const)
          : front
            ? /* The shares are set against each other, so they come together. */ ("groups>finding" as const)
            : ("groups>guides" as const);
    void (
      clear.put(layer, lines, spots) ||
      clear.put(
        layer,
        lines.map((q) => ("size" in q ? { ...q, size: 17 } : q)),
        spots,
        2,
      ) ||
      (only && clear.put(layer, [{ ...lines[0]!, size: 17 }, { text: "half gone" }], spots, 1))
    );
  });
  for (const r of quiet)
    clear.put(
      "groups>guides",
      [{ text: pct(r.s), tone: "muted" }],
      [8, 14, 22].flatMap((d) => [
        { x: X + d, y: r.y - 3, ay: 1 as const },
        { x: X - d, y: r.y + 3, ax: 1 as const },
        { x: X + d, y: r.y + 4 },
        { x: X - d, y: r.y - 3, ax: 1 as const, ay: 1 as const },
      ]),
    );
  // Each line's name: at its end where there is a margin for it, and close along it on a phone.
  const lines = (c: Curve, w: number) =>
    fitRows(s, label(c), w, c === front ? "b" : "r", 3).map((text) => ({
      text,
      weight: (c === front || hot.includes(c) || C.length === 2 ? "b" : "r") as "b" | "r",
      tone: (c === front ? "ink" : "muted") as "ink" | "muted",
    }));
  const ownEnd = (c: Curve): boolean => {
      const x = f.x(c.last);
      if (right - x < 26) return false;
      const l = lines(c, 150),
        e = f.y(c.steps.at(-1)!.s);
      return !!clear.put(
        "groups>marks",
        l,
        [
          { x: x + 9, y: e, ay: 0.5 },
          { x: x + 9, y: e + 2, ay: 1 },
          { x: x + 9, y: e - 4 },
          { x: x + 9, y: e - 14, ay: 0.5 },
          { x: x + 16, y: e - 24, ay: 0.5 },
        ],
        1,
      );
    },
    lost: Curve[] = [],
    /** Its name off to a side, with a thin line back to it. */
    led = (c: Curve): boolean => {
      const l = lines(c, 110),
        at = [0.9, 0.75, 0.6, 0.45, 0.3].flatMap((k) => {
          const v = leftAt(g, c, c.last * k);
          return v === null ? [] : [{ x: f.x(c.last * k), y: f.y(v) }];
        });
      for (const d of [16, 26, 38, 52, 68])
        for (const p of at)
          for (const up of [1, -1] as const) {
            const b = clear.put("groups>marks", l, [{ x: p.x, y: p.y - up * d, ax: 0.5, ay: up === 1 ? 1 : 0 }], 3);
            if (!b) continue;
            s.line("guides>marks", `M${r1(p.x)} ${r1(up === 1 ? b.y + b.h + 1 : b.y - 1)}V${r1(p.y - up * 3)}`, "gx-lead");
            return true;
          }
      return false;
    };
  if (s.words && C.length > 1) {
    if (atEnd) {
      const E = named
        .filter((c) => !ownEnd(c))
        .map((c) => {
          const l = lines(c, nameW - 8),
            h = s.size(l).h;
          return { c, l, h, y: f.y(level1(c, f)) };
        })
        .sort((a, b) => a.y - b.y);
      for (let k = 0; k < 80; k++) {
        E.forEach((e, i) => {
          const n = E[i + 1],
            d = n ? (e.h + n.h) / 2 + 2 - (n.y - e.y) : 0;
          if (n && d > 0.05) {
            e.y -= d / 2;
            n.y += d / 2;
          }
        });
        for (const e of E) e.y = Math.max(top + e.h / 2 - 8, Math.min(foot - e.h / 2 + 4, e.y));
      }
      for (const e of E) beside(s, "groups>marks", e.l, right + 12, e.y);
    } else
      for (const c of [...named].sort((a, b) => Number(main(b)) - Number(main(a))))
        if (!ownEnd(c) && !along(s, g, c, C, f, clear, lines(c, 150)) && !(c === front && led(c))) lost.push(c);
  }
  // The dark line is the one the title is about, so it is never left for the words under the picture to name: with no room beside it, it has a key of its own.
  const key = s.words && front && lost.includes(front) ? lost.splice(lost.indexOf(front), 1)[0]! : null;
  if (C.length > named.length) under(s, `The ${C.length - named.length} pale lines are the other ${plural(low(g.name("name")), 2)}.`);
  // Where the numbers behind a line get small the reader is told, beside the part of it that is broken. Then, with words to spare, when half had gone.
  let room = spare(g, C);
  // Some lines run too close to the next for a name of their own: the words under the picture give those, in view if the page has the words for it.
  if (lost.length) {
    lost.sort((a, b) => b.steps.at(-1)!.s - a.steps.at(-1)!.s);
    const t =
        lost.length === 1
          ? `The line with no name is ${inWords(lost[0]!.name)}.`
          : `The lines with no name are ${list(lost.map((c) => inWords(c.name)))}, from the top.`,
      w = t.split(" ").length - lost.length;
    under(s, t, w > room);
    if (w <= room) room -= w;
  }
  const thin = C.map((c) => ({ c, q: P.get(c)!.from })).filter((q) => q.q && (q.c === front || hot.includes(q.c) || C.length === 2));
  if (thin.length) {
    under(s, `A broken line has fewer than ${few(thin[0]!.c)} ${all(g) || "left"} still being followed.`, room < 12);
    const q = [...thin].sort((a, b) => f.x(a.q!.t) - f.x(b.q!.t))[0]!,
      tx = f.x(q.q!.t),
      lv = (x: number) => {
        const t = ((x - left) / (right - left)) * max;
        return f.y(q.c.steps.filter((p) => p.t <= t + 1e-9).at(-1)?.s ?? 100);
      },
      W = s.m(`under ${few(q.c)} left`, z, "r"),
      P1 = Array.from({ length: 40 }, (_, k) => tx + 4 + k * 7)
        .filter((x) => x + W < right + 2)
        .flatMap((x) => {
          const y = [0, 0.25, 0.5, 0.75, 1].map((k) => lv(x + W * k));
          return [
            { x, y: Math.max(...y) + 5 },
            { x, y: Math.min(...y) - 12, ay: 1 as const },
          ];
        })
        .slice(0, 40);
    if (room >= 2 && P1.length) {
      clear.bar(X, top - 10, X, foot, 1);
      if (clear.put("guides", [{ text: `under ${few(q.c)} left`, tone: "muted" }], P1, 2)) room -= 2;
    }
  }
  if (set(g, "halfSaid", false) && room >= 3)
    for (const c of C)
      if (c.half !== null && !(half && c.half === at)) {
        const hx = f.x(c.half),
          hy = f.y(50);
        clear.bar(hx - 5, hy - 5, hx + 5, hy + 5, 0);
        s.add("guides", `<circle class="gx-open" cx="${r1(hx)}" cy="${r1(hy)}" r="4.4"/>`);
        if (
          clear.put(
            "guides",
            [{ text: `half gone, ${when(g, c.half)}`, tone: "muted" }],
            [10, 16, 26, 40].flatMap((d) => [
              { x: hx, y: hy + d, ax: 0.5 as const },
              { x: hx - d, y: hy + d, ax: 1 as const },
              { x: hx + d, y: hy + d },
            ]),
          )
        )
          room -= 3;
      }
  const T = clockTicks(max, unitOf(g) || undefined, s.phone ? 5 : 7);
  if (!T.some((q) => Math.abs(q.v - at) < 1e-9) && !T.some((q) => Math.abs(f.x(q.v) - X) < 26)) T.push({ v: at, text: number(at, at % 1 ? 1 : 0) });
  s.h = footAxis(
    s,
    scale(0, max, left, right),
    T.sort((a, b) => a.v - b.v),
    foot,
    left,
    right,
    g.name("time"),
  );
  upright(s, "guides", X, Z * LEAD + 6, foot + 6, "gx-axis gx-dots");
  if (key) {
    const l = fitRows(s, label(key), s.w - EDGE - 34, "b", 2).map((text) => ({ text, weight: "b" as const })),
      y = s.h + 8;
    s.line("finding>finding", `M2 ${r1(y + (z * LEAD) / 2)}h22`, "gx-run gx-s-strong");
    s.write("finding", l, 32, y, "start");
    s.h = y + s.size(l).h + 4;
  }
  if (base) under(s, `The scale starts at ${base}%, not zero.`);
  const marks = C.flatMap((c) => c.steps.map((q) => ({ x: f.x(q.t), y: f.y(q.s), k: q.i, shade: shade(c) })));
  answers(s, stay, g, marks, front ? front.steps.map((q) => q.i) : []);
}
/** A name beside its own line and nearer to it than to any other: over the top line, under the lowest. */
function along(s: Scene, g: Graph, c: Curve, C: Curve[], f: Frame, clear: Clear, l: { text: string }[]): boolean {
  const z = s.size(l),
    off = each(g) ? TICK + 6 : 5,
    low1 = each(g) ? 6 : 5,
    at = (d: Curve, x: number) => {
      const t = ((x - f.left) / (f.right - f.left)) * f.max;
      const i = d.steps.findLastIndex((q) => q.t <= t + 1e-9),
        p = d.steps[i],
        n = d.steps[i + 1];
      return f.y(!p ? 100 : each(g) || !n ? p.s : p.s + ((n.s - p.s) * (t - p.t)) / (n.t - p.t));
    },
    spots: { x: number; y: number; ay: 0 | 1; cost: number }[] = [];
  for (let x = f.right - z.w; x > f.left + 4; x -= 6) {
    const w = [0, 0.25, 0.5, 0.75, 1].map((k) => at(c, x + z.w * k)),
      hi = Math.min(...w),
      lo = Math.max(...w),
      away = (y: number) => Math.min(...C.filter((d) => d !== c).flatMap((d) => [0, 0.5, 1].map((k) => Math.abs(at(d, x + z.w * k) - y))), 999);
    for (const [y, ay, mid] of [
      [hi - off, 1, hi - off - z.h / 2],
      [lo + low1, 0, lo + low1 + z.h / 2],
    ] as const) {
      const own = Math.abs((ay ? hi : lo) - mid),
        other = away(mid);
      if (other < own + (each(g) ? 8 : 4)) continue;
      spots.push({ x, y, ay, cost: (lo - hi) * 1.2 + (f.right - x) * 0.08 });
    }
  }
  return !!clear.put(
    "groups>marks",
    l as never,
    spots.sort((a, b) => a.cost - b.cost),
    each(g) ? 3 : 1,
  );
}
function tile(s: Scene, g: Graph): void {
  const H = s.tall ?? s.w * 0.75,
    C = curves(g),
    hot = leads(g, C),
    front = hot[0] ?? (C.length === 1 ? C[0]! : undefined),
    max = Math.max(...C.map((c) => c.last)),
    p = 8,
    f: Frame = {
      x: scale(0, max, p, s.w - p),
      y: scale(0, Math.max(100, ...C.flatMap((c) => c.steps.map((q) => q.s))), H - p, p),
      left: p,
      right: s.w - p,
      top: p,
      foot: H - p,
      max,
    },
    at = moment(g, C),
    field = dense(g, C, H * 1.3);
  s.h = H;
  s.line("ground", `M${p} ${r1(H - p)}H${r1(s.w - p)}`, "gx-grid");
  if (field) {
    const L = lives(C[0]!, f);
    s.add("marks", `<path class="gx-l gx-fine gx-s-soft" style="--w:1.2px" d="${L.went}${L.still}"/>`);
  }
  for (const c of [...C].sort((a, b) => Number(a === front) - Number(b === front))) {
    const q = paths(g, c, f),
      sh = c === front ? "strong" : !hot.length || hot.includes(c) || C.length === 2 ? "soft" : "quiet";
    s.line(c === front ? "finding" : "marks", q.main + q.tail.replace(/^M[-\d.]+ [-\d.]+/, ""), `gx-run gx-s-${sh}`);
    const v = leftAt(g, c, at);
    if (v !== null && (c === front || C.length === 2))
      s.marks(c === front ? "finding" : "marks", sh, [[f.x(at), f.y(v)]], c === front ? 6 : 5, { halo: true });
  }
  if (!hot.length && C.length > 1) {
    /* Nothing is dark where the title names nobody, so the small drawing darkens the line that ends highest. */ const c = [...C].sort(
        (a, b) => b.steps.at(-1)!.s - a.steps.at(-1)!.s,
      )[0]!,
      q = paths(g, c, f);
    s.line("finding", q.main, "gx-run gx-s-strong");
  }
  answers(
    s,
    stay,
    g,
    C.flatMap((c) => c.steps.map((q) => ({ x: f.x(q.t), y: f.y(q.s), k: q.i, shade: c === front ? ("strong" as const) : ("soft" as const) }))),
    front?.steps.map((q) => q.i) ?? [],
  );
}

/* ---------------- words ---------------- */

/** What those who are left still are, for the upright scale and the line under the title. */
const stillWord = (g: Graph): string => {
  const d = did(g),
    own = set(g, "still", "");
  if (own) return own;
  return d === "died"
    ? "still alive"
    : /^(?:failed|broke|stopped)$/.test(d)
      ? "still going"
      : d === "relapsed"
        ? "not relapsed"
        : /^(?:germinated|hatched|recovered|sold|resolved)$/.test(d)
          ? `not yet ${d}`
          : "still there";
};
/** The words a page has over, once the title, the names and the scales are written: what is only nice to know goes in where it fits. */
const spare = (g: Graph, C: Curve[]): number => {
  const n = (t: string) => t.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length;
  return (
    40 -
    n(titleOf(g)) -
    n(stay.count(g, g.brief)) -
    n(`${C.length > 1 ? C.map((c) => (g.brief ? short(c.name) : c.name)).join(" ") : ""} ${stillWord(g)} ${when(g, 1)} ${g.name("time")}`) -
    n(g.words(g.r.tested)) -
    5
  );
};

const total = (C: Curve[]) => C.reduce((n, c) => n + c.n, 0),
  sum = (C: Curve[], k: "gone" | "still") => C.reduce((n, c) => n + c.steps.reduce((m, q) => m + q[k], 0), 0);
function facts(g: Graph): Vouched[] {
  if (!curves(g).length) return [];
  const C = curves(g),
    hot = leads(g, C),
    order = [...hot, ...C.filter((c) => !hot.includes(c))],
    at = moment(g, C),
    u = unitOf(g),
    half = byHalf(g, C),
    when1 = half ? "" : ` at ${when(g, at)}`,
    left1 = `still there, left, stayed, kept${when1}`,
    out: Vouched[] = [];
  for (const c of order) {
    const v = leftAt(g, c, at);
    if (v !== null) out.push({ key: `left:${c.name}`, value: v, dp: 1, unit: "%", says: `${c.name} ${left1}` });
  }
  for (const c of order)
    if (c.half !== null)
      out.push({
        key: `half:${c.name}`,
        value: c.half,
        dp: c.half % 1 ? 1 : 0,
        unit: u ? plural(u, 2) : undefined,
        says: `${u}s until half of ${c.name} had gone, median`,
      });
  for (const c of order) {
    const v = leftAt(g, c, at);
    if (v !== null) out.push({ key: `gone:${c.name}`, value: 100 - v, dp: 1, unit: "%", says: `${c.name} gone, lost, ${did(g)}${when1}` });
  }
  if (order.length > 1) {
    const [a, b] = order.map((c) => leftAt(g, c, at));
    if (a !== null && b !== null && a !== undefined && b !== undefined)
      out.push({ key: "gap", value: Math.abs(a - b), dp: 1, unit: "points", says: `points apart, more, difference${when1}` });
  }
  out.push({ key: "at", value: at, dp: at % 1 ? 1 : 0, unit: u ? plural(u, 2) : undefined, says: `${u}s in, after, by` });
  if (total(C)) out.push({ key: "n", value: total(C), dp: 0, says: `${g.r.names.rows} in all, followed` });
  if (each(g))
    out.push(
      { key: "went", value: sum(C, "gone"), dp: 0, of: total(C), says: `${g.r.names.rows} who ${did(g)}` },
      { key: "still", value: sum(C, "still"), dp: 0, of: total(C), says: `${g.r.names.rows} still there when last seen` },
    );
  if (C.length > 1) for (const c of order) if (c.n) out.push({ key: `n:${c.name}`, value: c.n, dp: 0, says: `${g.r.names.rows} in ${c.name}` });
  return out;
}
const lineOf = (g: Graph, c: Curve): string => {
  const at = moment(g, curves(g)),
    v = leftAt(g, c, at);
  return `${c.name ? `${c.name}: ` : ""}${v === null ? `followed to ${when(g, c.last)}` : `${pct(v)} left at ${when(g, at)}`}${c.half !== null ? ` (half gone by ${when(g, c.half)})` : each(g) ? " (never down to half)" : ""}`;
};

const nothing = (s: Scene): void => {
  s.h = 40;
};
export const stay: Form = {
  id: "stay",
  offers(t, m) {
    const p = people(t, m);
    return (p.length ? p : finished(t, m)).slice(0, 3);
  },
  fromFile(o, told, m) {
    return start(o, told, m);
  },
  fromCopied(p, paper) {
    return copied(stay, p, paper);
  },
  facts,
  draw(s, g) {
    return curves(g).length ? draw(s, g) : nothing(s);
  },
  tile(s, g) {
    return curves(g).length ? tile(s, g) : nothing(s);
  },
  count(g, brief) {
    if (!curves(g).length) return "";
    const C = curves(g),
      n = total(C),
      rows = all(g),
      one1 = one(g),
      who = whoOf(one1 === "one" ? rows || "one" : one1),
      a = one1 === "one" ? "one" : `${/^[aeiou]/i.test(one1) ? "an" : "a"} ${one1}`,
      still = sum(C, "still") > 0,
      lead = rows && n ? `${number(n, 0)} ${rows}. ` : "";
    if (!each(g))
      return brief
        ? `Each dot is the share ${stillWord(g)}.`
        : `Each dot is the share ${stillWord(g)} ${unitOf(g) ? `that ${unitOf(g)}` : "at one count"}, out of all ${whoOf(all(g)) === "who" ? "who" : "that"} started.`;
    const seen = still ? `; each tick, one ${stillWord(g)} when last seen` : "",
      less = still ? `; each tick, one ${stillWord(g)}` : "";
    if (dense(g, C, 300))
      return `${brief ? "" : lead}Each line is ${a === "one" ? "one of them" : a}, as long as ${who === "who" ? "they stayed" : "it lasted"}${still ? `; a tick at its end is one ${stillWord(g)}${brief ? "" : " when last seen"}` : ""}.`;
    if (n > 600) return brief ? `The line falls as ${rows || "people"} go.` : `${lead}The line falls each time one ${did(g)}.`;
    return brief ? `Each step down is one ${who} ${did(g)}${less}.` : `${lead}Each step down is one ${who} ${did(g)}${seen}.`;
  },
  speak(g) {
    const C = curves(g);
    if (!C.length) return "";
    const hot = leads(g, C);
    return `${list([...hot, ...C.filter((c) => !hot.includes(c))].slice(0, 8).map((c) => lineOf(g, c)))
      .replace(/ and (?=[^:]*:)/, "; ")
      .replace(/, (?=[A-Z][^,:]*:)/g, "; ")}.`;
  },
  table(g) {
    const C = curves(g),
      T = cap(unitOf(g) || g.name("time")),
      e = each(g);
    return {
      heads: [
        ...(C.length > 1 ? [g.name("name") === "name" ? "Group" : g.name("name")] : []),
        T,
        "Left",
        ...(e ? [cap(did(g)), "Still there when last seen", "Followed until then"] : []),
      ],
      rows: C.flatMap((c) =>
        c.steps.map((q) => [
          ...(C.length > 1 ? [c.name] : []),
          number(q.t, q.t % 1 ? 1 : 0),
          pct(q.s),
          ...(e ? [String(q.gone), String(q.still), String(q.risk)] : []),
        ]),
      ),
    };
  },
  press(g, k) {
    const C = curves(g),
      c = C.find((q) => q.steps.some((x) => x.i === k))!,
      q = c.steps.find((x) => x.i === k)!,
      hot = leads(g, C),
      sh: Shade = c === hot[0] || C.length === 1 ? "strong" : "soft",
      T = g.val("time"),
      N = g.col("name")?.v,
      who = g.col("who") ? T.flatMap((t, i) => (t === q.t && (!N || N[i] === c.k) ? [word(g, "who", i)] : [])).filter(Boolean) : [];
    return {
      title: `${c.name ? `${c.name}, ` : ""}${c.name ? when(g, q.t) : when(g, q.t, true)}`,
      rows: [
        { shade: sh, text: `${pct(q.s)} still there` },
        ...(q.gone ? [{ text: `${q.gone} ${did(g)}` }] : []),
        ...(q.still ? [{ text: `${q.still} last seen, still there` }] : []),
        ...(who.length && who.length < 4 ? [{ text: list(who) }] : []),
        ...(each(g) ? [{ text: `${q.risk} followed until then` }] : q.risk ? [{ text: `${q.risk} still followed` }] : []),
      ],
    };
  },
  own(g) {
    if (!curves(g).length) return "Who is left as time passes";
    const C = curves(g),
      at = moment(g, C),
      R = C.flatMap((c) => {
        const v = leftAt(g, c, at);
        return v === null ? [] : [{ c, v }];
      }).sort((a, b) => b.v - a.v),
      who = all(g),
      words = (t: string) => t.split(/\s+/).length;
    if (C.length === 1)
      return C[0]!.half !== null
        ? `Half${who ? ` of the ${who}` : ""} had gone by ${when(g, C[0]!.half)}`
        : `${pct(R[0]?.v ?? C[0]!.steps.at(-1)!.s)}${who ? ` of the ${who}` : ""} were still there at ${when(g, at)}`;
    /* "No reminder had 75% left" says that nobody had: the one with a name of its own is spoken of first, and the other is what it is set against. */ const none =
        (q: (typeof R)[number]) => /^(?:no|not|none|nobody|nothing|never|neither|without)\b/i.test(q.c.name),
      [a, b] = none(R[0]!) && !none(R.at(-1)!) ? [R.at(-1)!, R[0]!] : [R[0]!, R.at(-1)!],
      /* "With a mentor" and "Under 30" say how or who, and stand after what they are said of. */ where = [a, b].every((q) =>
        /^(?:with|without|on|in|at|under|over|by|after|before|below|above|no|not|none|nobody|nothing|never|neither)\b/i.test(q.c.name),
      ),
      nm = (c: Curve) => (where || /^(?:none|nobody)$/i.test(c.name) ? c.name.charAt(0).toLowerCase() + c.name.slice(1) : inWords(c.name)),
      /* "80% of women were left", and "Text reminder had 80% left": a way of doing it isn't who was left. */ who1 =
        isPlural(a.c.name) && isPlural(b.c.name),
      one1 = where
        ? `${pct(a.v)} were left at ${when(g, at)} ${/^(?:no|not|none|nobody|nothing|never|neither)\b/i.test(a.c.name) ? "with " : ""}${nm(a.c)}`
        : who1
          ? `${pct(a.v)} of ${nm(a.c)} were left at ${when(g, at)}`
          : `${cap(a.c.name)} had ${pct(a.v)} left at ${when(g, at)}`,
      two = `${one1}, against ${pct(b.v)} ${where ? "" : who1 ? "of " : "for "}${nm(b.c)}`;
    return words(two) <= 14 ? two : one1;
  },
  means(g, a) {
    const C = curves(g),
      t = a.title ?? titleOf(g);
    if (!C.length || C.some((c) => c.steps.length < 2))
      return [
        { rule: "M7", what: "a group with fewer than two moments", ask: "How long was each one followed, and which of them had gone by then?" },
      ];
    const bad = C.find((c) => c.steps.some((q) => !Number.isFinite(q.s) || q.s > 100.5 || q.s < -0.5));
    if (bad) return [{ rule: "M11", what: `${bad.name || "the line"} goes over the whole` }];
    if (!each(g) && C.some((c) => c.steps.some((q, i) => i > 0 && q.s > c.steps[i - 1]!.s + 0.5)))
      return [
        { rule: "M11", what: "more are left later than earlier", ask: "Can the number left go up in your table, or is one of the counts mistyped?" },
      ];
    if (/\bhalf\b/i.test(t)) {
      const h = leads(g, C)[0] ?? (C.length === 1 ? C[0]! : undefined),
        v = h && set(g, "at", -1) >= 0 ? leftAt(g, h, set(g, "at", -1)) : null;
      if (v !== null && v !== undefined && v > 51.5)
        return [{ rule: "M11", what: `the title says half had gone by ${when(g, set(g, "at", 0))} and ${pct(v)} were left` }];
    }
    if (doubts(t)) return [];
    const at = moment(g, C),
      hot = leads(g, C)[0],
      up = /\b(?:longer|longest|more|most|better|best|higher|highest|outlast\w*)\b/i.test(t),
      down =
        /\b(?:sooner|soonest|faster|fastest|quicker|quickest|earlier|earliest|shorter|shortest|fewer|fewest|less|least|worst|worse|lower|lowest)\b/i.test(
          t,
        ),
      turn =
        /\b(?:left|quit|cancel\w*|died|dropped|failed|lost|churn\w*|went|gone)\b/i.test(t) &&
        !/\b(?:longer|longest|outlast\w*|stayed|still|better|best|worse|worst)\b/i.test(t);
    if (hot && C.length > 1 && up !== down) {
      const mine = leftAt(g, hot, at),
        rest = C.filter((c) => c !== hot)
          .map((c) => leftAt(g, c, at))
          .filter((v): v is number => v !== null),
        high = (up && !turn) || (down && turn && /\b(?:fewer|fewest|less|least)\b/i.test(t));
      if (mine !== null && rest.length) {
        const top = Math.max(...rest),
          low1 = Math.min(...rest);
        if (high ? mine < low1 : mine > top)
          return [{ rule: "M11", what: `the title says ${low(hot.name)} did ${high ? "better" : "worse"} and at ${when(g, at)} it did not` }];
      }
    }
    return [];
  },
};
const inWords = (n: string): string => (/^[A-Z][a-z]+(?:\s[a-z]|$)/.test(n) && /\s/.test(n) ? low(n) : n);
/** The answer copied numbers that a table's own picture vouches for, name by name: that picture shows them with the rest of the table behind them. */
export function copied(f: Form, p: Copied, paper: Paper): Made | null {
  const cells = p.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [{ name: r.name, v: c.v, dp: c.dp }] : [])));
  if (cells.length < 2 || p.kind === "cloud" || p.kind === "dates") return null;
  const told: Told = {
    title: p.title,
    strong: p.strong,
    measure: p.measure,
    rowIs: p.rowIs,
    rowsAre: p.rowsAre,
    ...(p.note ? { note: p.note } : {}),
    ...(p.tested ? { tested: p.tested } : {}),
  };
  for (const t of paper.m.tables)
    for (const o of f.offers(t, paper.m)) {
      const q = f.fromFile(o, told, paper.m);
      if (!("g" in q)) continue;
      const V = f.facts(new Graph(q.g.recipe, q.g.data!)),
        low1 = (s: string) => s.toLowerCase();
      if (cells.every((c) => V.some((v) => Math.abs(v.value - c.v) <= 0.5 * 10 ** -c.dp + 1e-9 && low1(v.says).includes(low1(c.name))))) return q;
    }
  return null;
}
