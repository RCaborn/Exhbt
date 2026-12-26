import { claim } from "./claims";
import type { Settled } from "./card";
import { colOf, saysMean, tableOf, visible, wordCount, type Titled, type View } from "./choose";
import { whereOf, type F } from "./facts";
import { inside, low } from "./laid";
import { plainName, plainNumber, quantile, squash, withUnit } from "./num";
import { PLOT_LIMITS } from "./recipe";
import { cap } from "./simple";
import { has, sayCol, type Col, type Table } from "./table";

/**
 * The title code writes when nobody else's stands: what the marks show, in one sentence, with each number a slot that is worked out again when a row is
 * edited. "Limpet length averaged 27.1 mm on the exposed shore and 31.4 mm on the sheltered shore". A label ("Length by shore") is left only where no such
 * sentence is true.
 */
const LEADS = /^(?:with|without|before|after|in|on|at|under|over|during|from|by)\b/i,
  rx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** How the write-up places each group: "on the exposed shore", "in the park", "with the tie", "on route 9". Where it has no place for one of them, all are "for" theirs. */
function placed(by: Col, levels: readonly string[], text: string): string[] {
  const noun = low(plainName(by.say ?? by.name)),
    own = /^[a-z][a-z ]{2,20}$/.test(noun) && !/^(?:group|type|kind|category|class|condition|treatment|name|set|level)$/.test(noun) ? noun : "";
  // "On" and "off" are on and off of something.
  if (levels.every((l) => /^(?:on|off)$/i.test(l))) return levels.map((l) => (own ? `with the ${own} ${low(l)}` : `when ${low(l)}`));
  if (levels.every((l) => LEADS.test(l))) {
    const L = levels.map((l) => low(l.replace(/_/g, " "))),
      rest = L.map((l) => l.replace(LEADS, "").trim());
    return L.length === 2 && rest[0] && rest[0] === rest[1] && !/^(?:from|by|during|under|over|at)\b/.test(L[1]!)
      ? [L[0]!, LEADS.exec(L[1]!)![0]]
      : L;
  }
  // A route called 9 or a plot called A is "route 9" and "plot A" in a sentence.
  const bare = levels.every((l) => /^(?:\d{1,4}|[A-Z]\d?)$/.test(l)),
    name = (l: string) => (bare && own ? `${own} ${l}` : /^\p{Lu}\p{Ll}/u.test(l) ? inside(l, text) : l.replace(/_/g, " ")),
    after = `(?: (?:${[own ? rx(own) : "", "group", "half", "side", "team"].filter(Boolean).join("|")})\\b)?`;
  const at = levels.map((l) => {
    if (LEADS.test(l)) return low(l);
    if (/^no[ _]/i.test(l)) return `with ${low(l.replace(/_/g, " "))}`;
    const n = new Map<string, number>(),
      hit = (k: string) => n.set(k, (n.get(k) ?? 0) + 1),
      L = rx(name(l));
    for (const q of text.matchAll(new RegExp(`\\b(on|in|at|with|under|during|from) ((?:the |an? )?)${L}(?![\\w-])(${after})`, "gi")))
      hit(`${q[1]!.toLowerCase()} ${q[2]!.toLowerCase()}${name(l)}${(q[3] ?? "").toLowerCase()}`);
    if (!n.size)
      for (const q of text.matchAll(new RegExp(`\\bthe ${L}( (?:group|half|team|side))\\b`, "gi"))) hit(`in the ${name(l)}${q[1]!.toLowerCase()}`);
    // "On the exposed shore" says more than "on the exposed", which is the same words cut short.
    return [...n].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([k]) => k)[0];
  });
  return at.every((q) => q) ? (at as string[]) : levels.map((l, i) => (LEADS.test(l) || /^no[ _]/i.test(l) ? at[i]! : `for ${name(l)}`));
}

/** The steps of a scale in their order, as the rows write them: doses, periods and ages that several were measured at. */
const steps = (c: Col, t: Table): string[] | null => {
  const on = new Map<string, number>();
  for (let i = 0; i < t.n; i++)
    if (t.keep[i] && has(c, i)) {
      const l = c.levels && c.lv ? c.levels[c.lv[i]!]! : c.num && c.num[i]! % 1 === 0 ? String(c.num[i]) : "";
      on.set(l, (on.get(l) ?? 0) + 1);
      if (on.size > 24) return null;
    }
  const L = [...on.keys()].map((l) => ({ l, v: Number(/^[^\d]*(\d+(?:\.\d+)?)/.exec(l)?.[1] ?? NaN) }));
  return L.length < 3 || L.some((q) => !Number.isFinite(q.v)) || new Set(L.map((q) => q.v)).size < L.length || [...on.values()].some((n) => n < 2)
    ? null
    : L.sort((a, b) => a.v - b.v).map((q) => q.l);
};
/** The average at one step of a scale of numbers, which no list of facts has: worked out from its rows as every other is, and kept with the rest. */
function made(m: Settled, t: Table, y: Col, kind: "mean" | "median", at: { col: string; value: string }[]): F | undefined {
  const v: number[] = [];
  for (let i = 0; i < t.n; i++)
    if (
      t.keep[i] &&
      has(y, i) &&
      at.every((q) => {
        const c = colOf(t, q.col);
        return !!c && has(c, i) && (c.levels && c.lv ? c.levels[c.lv[i]!] : String(c.num?.[i])) === q.value;
      })
    )
      v.push(y.num![i]!);
  if (v.length < 2) return undefined;
  v.sort((a, b) => a - b);
  const conds = at.map((q) => ({ ...q, op: "=" as const })),
    near = m.facts.find((f) => f.table === t.id && f.kind === kind && f.cols[0] === y.name && !f.conds.length),
    dp = Math.max(y.dp + (y.dp ? 0 : 1), /\.(\d+)/.exec(near?.text ?? "")?.[1]!.length ?? 0),
    value = Number((kind === "mean" ? v.reduce((a, q) => a + q, 0) / v.length : quantile(v, 0.5)).toFixed(dp));
  const f: F = {
    id: `F${Math.max(0, ...m.facts.map((q) => Number(q.id.slice(1)) || 0)) + 1}`,
    kind,
    table: t.id,
    cols: [y.name, ...at.map((q) => q.col)],
    where: whereOf(conds),
    conds,
    value,
    text: withUnit(plainNumber(value, value % 1 || y.dp ? dp : 0), y.unit),
    from: "all",
    n: v.length,
    unit: y.unit,
    meets: [],
    pull: 0,
    words: "",
  };
  m.facts.push(f);
  return f;
}

export function finding(m: Settled, v: View, mark?: F, /** The average the picture draws. */ centre?: "mean" | "median"): Titled | null {
  return told(m, v, mark, centre).say;
}
/** Which way every line goes as the scale under it rises, where they all go one way all along: "weaker as more was replaced" is then borne out by the rows, whatever words the write-up has. */
export const steady = (m: Settled, v: View, mark?: F): number => told(m, v, mark).way;
function told(m: Settled, v: View, mark?: F, drawn?: "mean" | "median"): { say: Titled | null; way: number } {
  let way = 0;
  const none = { say: null, way };
  // A picture of the slowest twentieth isn't about its middle, which may not have moved.
  if ((mark && !/^(?:mean|median|diff|percent|ratio|corr|slope|share|count)$/.test(mark.kind)) || mark?.parts?.some((p) => /^p\d/.test(p.kind)))
    return none;
  const t = tableOf(m, v.table),
    y = t && colOf(t, v.y[0]);
  if (!t || !y || v.y.length !== 1 || v.small || t.turned || y.type !== "number" || !y.num || y.tests) return none;
  const vis = visible(m, v),
    by = colOf(t, v.by),
    x = colOf(t, v.x),
    kind =
      v.form === "spreads"
        ? (mark?.parts?.[0].kind ?? mark?.kind) === "mean"
          ? "mean"
          : "median"
        : drawn
          ? drawn
          : saysMean(vis, mark)
            ? "mean"
            : "median";
  const fact = (...at: [Col, string][]): F | undefined =>
    m.facts.find(
      (f) =>
        f.table === t.id &&
        f.kind === kind &&
        f.cols[0] === y.name &&
        f.conds.length === at.length + v.only.length &&
        [...at.map(([c, value]) => ({ col: c.name, value })), ...v.only].every((q) =>
          f.conds.some((c) => c.col === q.col && c.op === "=" && c.value === q.value),
        ),
    ) ?? (at.some(([c]) => c === x) ? made(m, t, y, kind, [...at.map(([c, value]) => ({ col: c.name, value })), ...v.only]) : undefined);
  const head = low(squash(plainName(sayCol(t, y.name)).replace(/\([^)]*\)|,(?!\d).*$/g, ""))),
    row = low(t.rowName),
    Y =
      /^[a-z]{3,}$/.test(row) &&
      !/^(?:row|name|reading|record|entry|line|item|sample|case|value|test|run|day|week|month|year|observation|participant|person|player|student|response|answer)$/.test(
        row,
      ) &&
      /^(?:length|height|width|depth|weight|mass|size|age|speed|strength|density|diameter|thickness|area|volume|temperature|score|yield|price)$/.test(
        head,
      )
        ? `${row} ${head}`
        : head;
  if (/[{}]/.test(`${Y} ${by?.levels?.join(" ") ?? ""}`)) return none; // A name with a slot's own brackets would be read as a slot.
  if (!/[a-z]{3}/.test(Y) || /^(?:value|result|number|count|amount|reading|measurement|figure)s?$/.test(Y)) return none;
  const many = /[a-z]{2,}(?<!s)s(?: (?:[a-z]+ed|per|of|in|out|each|made|sold|won|lost|taken|seen)\b.*)?$/.test(Y),
    be = many ? "were" : "was",
    centre = kind === "mean" ? "averaged" : `${be} typically`,
    text = m.wrote ?? m.text,
    tries: string[] = [],
    use: F[] = [],
    inThe = /, ([a-z]{4,}s)$/.exec(y.say ?? "")?.[1] ?? "",
    id = (f: F) => {
      if (!use.includes(f)) use.push(f);
      return `{${f.id}}`;
    };
  const ends = by?.levels && by.levels.length > 1 && !(by.levels.length > 2 && steps(by, t)) ? by.levels : null;
  if (!v.x && ends && ["marks", "nothing", "spreads"].includes(v.form)) {
    const F1 = ends.map((l) => fact([by!, l]));
    if (F1.some((f) => !f || f.n < 2)) return none;
    const at = placed(by!, ends, text);
    // "1.3 for no and 0.8 for yes", or "4 for A and 6 for B", tells a stranger nothing: only the student can say what they are.
    if (at.some((q) => /^(?:for|with) (?:yes|no|y|n|true|false|[A-Z]{1,2}\d{0,3}|\d+(?:\.\d+)?)$/i.test(q))) return none;
    const near = (a: F, b: F) => Math.abs(a.value - b.value) < 0.02 * Math.max(Math.abs(a.value), Math.abs(b.value));
    if (ends.length === 2) {
      if (near(F1[0]!, F1[1]!) && v.form !== "nothing" && !mark?.unclear) return none;
      const two = `${id(F1[0]!)} ${at[0]} and ${id(F1[1]!)} ${at[1]}`;
      if (v.form === "nothing" || mark?.unclear) tries.push(`No clear difference in ${Y}, ${two}`);
      tries.push(`${Y} ${centre} ${two}`);
    } else {
      const S = F1.map((f, i) => ({ f: f!, at: at[i]! })).sort((a, b) => b.f.value - a.f.value),
        a = S[0]!,
        b = S.at(-1)!;
      if (a.f.text !== S[1]!.f.text && b.f.text !== S.at(-2)!.f.text)
        tries.push(`${Y} ${be} highest ${a.at}, ${id(a.f)}, and lowest ${b.at}, ${id(b.f)}`);
    }
  }
  // Along steps that were each measured more than once, the last step says where the groups got to, and a steady run says how far it went.
  const S = x ? steps(x, t) : by && !v.x ? steps(by, t) : null,
    on = x ?? by;
  if (S && on) {
    const X = low(squash(plainName(sayCol(t, on.name)).replace(/\([^)]*\)|,(?!\d).*$/g, ""))),
      say = (l: string) => (!/^[\d.]+$/.test(l) ? l : on.unit ? withUnit(l, on.unit) : `${X} ${l}`),
      time = /^(?:period|week|day|month|year|round|trial|session|hour|minute|visit|term|age|block|attempt)\b/.test(X),
      when = (l: string) => `${time ? "by" : "at"} ${say(l)}`,
      first = S[0]!,
      last = S.at(-1)!;
    const run = (F1: (F | undefined)[], who: string) => {
      if (!F1.every((f) => f && f.n > 1)) return;
      const a = F1[0]!,
        b = F1.at(-1)!,
        go = Math.sign(b.value - a.value),
        size = Math.abs(b.value - a.value),
        back = Math.max(...F1.slice(1).map((f, i) => go * (F1[i]!.value - f!.value))),
        what = `${Y}${who ? ` ${who}` : ""}`;
      if (go && back < size * 0.15)
        return { way: go, s: `${what} ${go > 0 ? "rose" : "fell"} from ${id(a)} at ${say(first)} to ${id(b)} at ${say(last)}` };
      return { way: 0, s: `${what} ${centre} ${id(a)} at ${say(first)} and ${id(b)} at ${say(last)}` };
    };
    if (x && by?.levels?.length === 2) {
      const at = placed(by, by.levels, text),
        R = by.levels.map((l, k) =>
          run(
            S.map((q) => fact([x, q], [by, l])),
            at[k]!,
          ),
        ),
        k = Math.max(
          0,
          by.levels.findIndex((l) => mark?.conds.some((c) => c.col === by.name && c.value === l)),
        );
      // Both groups went one way all along, so one of them says how far. Otherwise what sets them apart is where each got to.
      if (R[0]?.way && R[0].way === R[1]?.way) {
        way = R[0].way;
        tries.push(R[k]!.s);
      }
      const F1 = by.levels.map((l) => fact([x, last], [by, l]));
      if (F1.every((f) => f && f.n > 1)) tries.push(`${when(last)} ${Y} ${centre} ${id(F1[0]!)} ${at[0]} and ${id(F1[1]!)} ${at[1]}`);
    } else if (!x || !by) {
      const r = run(
        S.map((l) => fact([on, l])),
        "",
      );
      if (r) {
        way = r.way;
        tries.push(r.s);
      }
    }
  }
  for (const s of tries) {
    const title = cap(squash(inThe && !y.unit ? s.replace("}", `} ${inThe}`) : s)),
      uses = use.filter((f) => title.includes(`{${f.id}}`));
    if (wordCount(title) <= PLOT_LIMITS.titleMost + 2 && (!mark || !claim(m, title, { v, f: mark }, uses, []))) return { say: { title, uses }, way };
  }
  return { say: null, way };
}
