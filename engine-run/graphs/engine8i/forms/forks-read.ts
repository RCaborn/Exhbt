import { cap, finish, groups, headed, made, number, numbers, squash } from "./kit";
import type { Form, Made, Material, Table, Told } from "./types";
import type { Recipe } from "../recipe";

/**
 * Finds a decision tree: a question, an answer on each branch, and what is left at the ends, whether that is how many came out a certain way or how much
 * money. It comes as text printed by R's rpart or by scikit-learn, as a row for each node with the one it hangs from, as a row for each rule ("contract =
 * monthly and tenure < 12"), as a column for each question with the later ones blank, or as choices with the chances and payoffs under each.
 */
export type Fork = {
  /** The node it hangs from, or none for the whole. */ up: number | null;
  /** What is asked of everybody here. */ ask?: string;
  /** The answer that led here. */ is?: string;
  n?: number;
  hit?: number;
  /** How likely this answer is, out of one. */ chance?: number;
  worth?: number;
};
export type Forest = {
  nodes: Fork[];
  /** What was counted at the ends: "left". */ hit?: string;
  /** Money or another amount at the ends, weighed by its chances. */ money: boolean;
  unit?: string;
  dp: number;
  who?: string;
  table?: string;
  notes: string[];
  ask?: string;
};

const N = "-?\\d[\\d,]*(?:\\.\\d+)?",
  val = (s: string): number => Number(s.replace(/[\u00a3$\u20ac,%\s]/g, "").replace(/[\u2212\u2013]/g, "-")),
  tidy = (s: string): string => cap(squash(s.replace(/[_.](?=[A-Za-z])/g, " ").replace(/["'`]/g, ""))),
  figure = (s: string): string =>
    new RegExp(`^${N}$`).test(s.trim()) ? number(Number(s.replace(/,/g, "")), Math.min(2, (/\.(\d*?)0*$/.exec(s.trim())?.[1] ?? "").length)) : s;
/** "age <= 30.5" is a question about age and the answer "up to 30.5". */
export function condition(s: string): { q?: string; a: string } {
  const t = squash(s.replace(/^\s*(?:if|when|and|&)\s+/i, "").replace(/[()]/g, "")),
    m = /^(.+?)\s*(<=|>=|==|!=|<|>|=|\u2264|\u2265|:)\s*(.+)$/.exec(t) ?? /^(.+?)\s+(is|under|over|below|above|up to|at least)\s+(.+)$/i.exec(t);
  if (!m) return { a: tidy(t) };
  const v = figure(
      m[3]!
        .replace(/,(?=[A-Za-z])/g, " or ")
        .replace(/_/g, " ")
        .trim(),
    ),
    op = m[2]!.toLowerCase(),
    yes = /^(?:0|no|false)$/i.test(v) ? "No" : /^(?:1|yes|true)$/i.test(v) ? "Yes" : v;
  return {
    q: tidy(m[1]!),
    a:
      op === "<=" || op === "\u2264" || op === "up to"
        ? `Up to ${v}`
        : op === "<" || op === "under" || op === "below"
          ? `Under ${v}`
          : op === ">=" || op === "\u2265" || op === "at least"
            ? `${v} or more`
            : op === ">" || op === "over" || op === "above"
              ? `Over ${v}`
              : op === "!="
                ? `Not ${v}`
                : cap(yes),
  };
}
/** Every question has two answers or more, all to the same thing, and those who gave them add up to those who were asked. */
function sound(f: Forest | null): Forest | null {
  if (!f || f.nodes.length < 5 || f.nodes.length > 40) return null;
  const kids = (k: number) => f.nodes.flatMap((n, i) => (n.up === k ? [i] : [])),
    ends = f.nodes.filter((_, i) => !kids(i).length).length;
  if (f.nodes.filter((n) => n.up === null).length !== 1 || ends > 14 || f.nodes.some((_, i) => kids(i).length === 1)) return null;
  for (let i = f.nodes.length - 1; i >= 0; i--) {
    const K = kids(i),
      n = f.nodes[i]!;
    if (!K.length) continue;
    for (const part of ["n", "hit"] as const) {
      const all = K.map((k) => f.nodes[k]![part]);
      if (all.some((x) => x === undefined)) continue;
      const t = all.reduce<number>((a, x) => a + x!, 0);
      if (n[part] === undefined) n[part] = t;
      else if (Math.abs(n[part]! - t) > Math.max(1, t * 0.012) && !f.ask)
        f.ask = `The branches under ${n.is ? `"${n.is}"` : "the first question"} hold ${number(t)}${part === "hit" ? ` ${f.hit ?? "of them"}` : ""} and the group they come from holds ${number(n[part]!)}. Which is right?`;
    }
  }
  if (!f.money && f.nodes.some((n) => n.n === undefined || !(n.n > 0) || (n.hit !== undefined && n.hit > n.n))) return null;
  if (!f.money && f.nodes.some((n) => n.hit === undefined)) {
    for (const n of f.nodes) delete n.hit;
    delete f.hit;
  }
  return f;
}

/* ---------------- printed by a program ---------------- */

/** "2) Contract=Month-to-month 220 99 No (0.55 0.45)", each line's number telling which line it hangs from. */
function rpart(text: string): Forest | null {
  const head = /node\), split, n, loss, yval/.test(text),
    L = [...text.matchAll(/^[ \t]*(\d{1,5})\)[ \t]+(.+?)[ \t]+(\d+)[ \t]+(\d+(?:\.\d+)?)[ \t]+(\S+)[ \t]+\(([\d. e-]+)\)[ \t]*\*?[ \t]*$/gm)];
  if (!head || L.length < 5) return null;
  const at = new Map(L.map((m, i) => [Number(m[1]), i])),
    kinds = [...new Set(L.map((m) => m[5]!))];
  if (kinds.length !== 2) return null;
  // The rarer of the two is what a tree like this looks for.
  const root = L[0]!,
    want = kinds.find((k) => k !== root[5])!,
    nodes: Fork[] = L.map((m) => {
      const n = Number(m[3]),
        loss = Number(m[4]),
        up = at.get(Math.floor(Number(m[1]) / 2)),
        c = m[2] === "root" ? null : condition(m[2]!);
      return { up: up === undefined || m[2] === "root" ? null : up, ...(c ? { is: c.a } : {}), n, hit: m[5] === want ? n - loss : loss };
    });
  L.forEach((m, i) => {
    const c = m[2] === "root" ? null : condition(m[2]!),
      up = nodes[i]!.up;
    if (c?.q && up !== null) nodes[up]!.ask ??= c.q;
  });
  return { nodes, hit: /^(?:yes|1|true)$/i.test(want) ? undefined : want, money: false, dp: 0, notes: [] };
}
/** scikit-learn's `export_text` with its weights: "|   |--- weights: [12.00, 40.00] class: left". */
function sklearn(text: string): Forest | null {
  const L = text.split(/\r?\n/).flatMap((l) => {
    const m = /^((?:\|\s{2,3})*)\|---\s*(.+?)\s*$/.exec(l);
    return m ? [{ d: (m[1]!.match(/\|/g) ?? []).length, t: m[2]! }] : [];
  });
  if (L.length < 6) return null;
  const nodes: Fork[] = [{ up: null }],
    path = [0],
    kinds: string[] = [];
  let two = 0;
  for (const l of L) {
    const w = /^weights:\s*\[([^\]]+)\]\s*class:\s*(\S+)/.exec(l.t),
      k = path[l.d];
    if (k === undefined) return null;
    if (w) {
      const W = w[1]!.split(",").map(Number);
      if (W.length !== 2) return null;
      two++;
      nodes[k]!.n = W[0]! + W[1]!;
      nodes[k]!.hit = W[1]!;
      const i = W[1]! > W[0]! ? 1 : 0;
      kinds[i] = w[2]!;
      continue;
    }
    if (/^class:|^value:/.test(l.t)) return null;
    const c = condition(l.t);
    nodes[k]!.ask ??= c.q;
    nodes.push({ up: k, is: c.a });
    path[l.d + 1] = nodes.length - 1;
    path.length = l.d + 2;
  }
  return two ? { nodes, hit: kinds[1] && !/^(?:yes|1|true)$/i.test(kinds[1]) ? kinds[1] : undefined, money: false, dp: 0, notes: [] } : null;
}

/* ---------------- in a table ---------------- */

const ID = /^(?:node|id|node id|step|no\.?|number|#|branch)$/i,
  UP = /^(?:parent|parent node|from node|under|comes from|up|parent id|hangs from)$/i,
  RULE = /^(?:rule|rules|path|condition|conditions|split|branch|segment|group|leaf|if|answer|criteria|route)s?$/i,
  COUNT =
    /^(?:n|count|total|size|samples?|people|customers?|patients?|students?|pupils?|cases|members?|loans?|orders?|users?|employees?|number(?: of .*)?|in group|how many|all|reached)$/i,
  PROB = /\b(?:prob\w*|chance|likelihood|p)\b/i,
  PAY = /\b(?:payoff|pay-off|pay off|profit|loss|cost|value|outcome value|return|revenue|net|npv|worth|result|saving|income)\b/i;
const share = (c: { name: string; unit?: string }) => c.unit === "%" || /%|\b(?:share|rate|percent\w*|proportion|probability)\b/i.test(c.name),
  hitName = (s: string): string =>
    squash(s.replace(/\([^)]*\)|%|\b(?:number|share|rate|percent\w*|proportion|probability|count|of|who|that|total|were)\b/gi, " ")).toLowerCase();
/** The column that counts a group and the one that says how many of it came out a certain way, as a count or as a share of the group. */
function counted(t: Table, not: readonly string[]): { n: (i: number) => number; hit?: (i: number) => number; said?: string; who?: string } | null {
  const V = numbers(t, 3).filter((c) => !not.includes(c.name) && !ID.test(c.name.trim())),
    n = V.find((c) => COUNT.test(c.name.trim()) && !share(c));
  if (!n) return null;
  const h = V.find(
      (c) => c !== n && (share(c) || Array.from(c.num!).every((x, i) => !Number.isFinite(x) || (x <= n.num![i]! + 1e-9 && Number.isInteger(x)))),
    ),
    top = h ? Math.max(...Array.from(h.num!).filter(Number.isFinite)) : 0,
    who = /^(?:n|count|total|size|samples?|cases|in group|how many|all|reached|number)$/i.test(n.name.trim())
      ? undefined
      : squash(n.name.replace(/^number of /i, "")).toLowerCase();
  return {
    n: (i) => n.num![i]!,
    ...(h
      ? {
          hit: (i: number) => (share(h) ? Math.round((n.num![i]! * h.num![i]!) / (top > 1.0001 || h.unit === "%" ? 100 : 1)) : h.num![i]!),
          ...(hitName(h.name) ? { said: hitName(h.name) } : {}),
        }
      : {}),
    ...(who ? { who } : {}),
  };
}
/** A row for each node and the one it hangs from. */
function hung(t: Table): Forest | null {
  const C = t.cols.filter((c) => !c.made),
    id = headed(C, ID),
    up = headed(C, UP, [id]),
    rule = headed(C, /^(?:rule|condition|split|answer|branch|label|if|question|criteria|decision)s?$/i, [id, up]);
  if (!id || !up || !rule || t.n < 5 || t.n > 40) return null;
  const q = counted(t, [id.name, up.name, rule.name]),
    pay = numbers(t, 2).find((c) => PAY.test(c.name));
  if (!q || (pay && !q.hit && /\b(?:born|year)\b/i.test(pay.name))) return null;
  const at = new Map(id.raw.map((r, i) => [squash(r), i])),
    nodes: Fork[] = Array.from({ length: t.n }, (_, i) => {
      const u = squash(up.raw[i] ?? ""),
        k = u ? at.get(u) : undefined,
        c = condition(rule.raw[i] ?? "");
      return { up: k ?? null, ...(k !== undefined ? { is: c.a } : {}), n: q.n(i), ...(q.hit ? { hit: q.hit(i) } : {}) };
    });
  nodes.forEach((n, i) => {
    if (n.up !== null) {
      const c = condition(rule.raw[i] ?? "");
      if (c.q) nodes[n.up]!.ask ??= c.q;
    }
  });
  return { nodes, ...(q.said ? { hit: q.said } : {}), money: false, dp: 0, ...(q.who ? { who: q.who } : {}), table: t.id, notes: [] };
}
/** A tree out of the ways to its ends. */
function grown(ways: { q?: string; a: string }[][], ends: Fork[]): Fork[] | null {
  const nodes: Fork[] = [{ up: null }],
    at = new Map<string, number>([["", 0]]);
  for (const [i, W] of ways.entries()) {
    if (!W.length) return null;
    let key = "",
      k = 0;
    for (const [j, c] of W.entries()) {
      if (c.q) {
        if (nodes[k]!.ask && nodes[k]!.ask !== c.q) return null;
        nodes[k]!.ask = c.q;
      }
      key += `|${c.q ?? ""}=${c.a}`.toLowerCase();
      let next = at.get(key);
      if (next === undefined) {
        next = nodes.push({ up: k, is: c.a }) - 1;
        at.set(key, next);
      } else if (j === W.length - 1) return null;
      k = next;
    }
    Object.assign(nodes[k]!, ends[i], { up: nodes[k]!.up });
  }
  return nodes;
}
/** A row for each rule: "contract = monthly and tenure < 12". */
function ruled(t: Table): Forest | null {
  const C = t.cols.filter((c) => !c.made && !c.num),
    rule = headed(C, RULE);
  if (!rule || t.n < 3 || t.n > 14) return null;
  const parts = rule.raw.map((r) => r.split(/\s+(?:and|AND|then)\s+|\s*(?:&+|\u2192|\u203a|->|;|\|)\s*|,\s+(?=[A-Za-z])/).filter((x) => x.trim()));
  if (Math.max(...parts.map((p) => p.length)) < 2 || new Set(parts.map((p) => p[0]!.toLowerCase())).size < 2) return null;
  const q = counted(t, [rule.name]);
  if (!q) return null;
  const W = parts.map((p) => p.map(condition));
  if (!W.some((w) => w.some((c) => c.q))) return null;
  const nodes = grown(
    W,
    W.map((_, i) => ({ up: null, n: q.n(i), ...(q.hit ? { hit: q.hit(i) } : {}) })),
  );
  return nodes && { nodes, ...(q.said ? { hit: q.said } : {}), money: false, dp: 0, ...(q.who ? { who: q.who } : {}), table: t.id, notes: [] };
}
/** A column for each question, the later ones blank where nothing more was asked. */
function stepped(t: Table, text: string): Forest | null {
  if (!/\b(?:decision|classification|regression) tree\b|\btree\b[^.]{0,60}\b(?:split|branch|leaf|leaves|question)/i.test(text) || t.n < 3 || t.n > 14)
    return null;
  const q = counted(t, []);
  if (!q) return null;
  const C = t.cols.filter((c) => !c.made && !c.num && !ID.test(c.name.trim()) && !RULE.test(c.name.trim()));
  if (C.length < 2 || !C.slice(1).some((c) => c.raw.some((r) => !r || /^[-\u2013\u2014]$/.test(r)))) return null;
  let last = "";
  const W = Array.from({ length: t.n }, (_, i) =>
      C.flatMap((c, j) => {
        let r = squash(c.raw[i] ?? "");
        if (j === 0) {
          r = r || last;
          last = r;
        }
        return r && !/^[-\u2013\u2014]$/.test(r) ? [{ q: tidy(c.name), a: cap(condition(r).a) }] : [];
      }),
    ),
    nodes = grown(
      W,
      W.map((_, i) => ({ up: null, n: q.n(i), ...(q.hit ? { hit: q.hit(i) } : {}) })),
    );
  return nodes && { nodes, ...(q.said ? { hit: q.said } : {}), money: false, dp: 0, ...(q.who ? { who: q.who } : {}), table: t.id, notes: [] };
}
/** Choices, what could come of each with its chance, and what that would be worth. */
function choices(t: Table): Forest | null {
  const C = t.cols.filter((c) => !c.made),
    a = headed(
      C.filter((c) => !c.num),
      /\b(?:choice|option|decision|action|alternative|strategy|plan|route|bid)\b/i,
    ),
    b = headed(
      C.filter((c) => !c.num),
      /\b(?:outcome|event|scenario|state|result|demand|market|weather|case|what happens)\b/i,
      [a],
    ),
    V = numbers(t, 3),
    p = V.find((c) => PROB.test(c.name)),
    w = V.find((c) => c !== p && (PAY.test(c.name) || (!!c.unit && /^[\u00a3$\u20ac]/.test(c.unit))));
  if (!a || !b || !p || !w || t.n < 3 || t.n > 14) return null;
  let last = "";
  const who = Array.from({ length: t.n }, (_, i) => (last = squash(a.raw[i] || "") || last)),
    names = [...new Set(who)],
    by = p.unit === "%" || Math.max(...Array.from(p.num!)) > 1.0001 ? 100 : 1;
  if (names.length < 2 || names.length > 6) return null;
  const nodes: Fork[] = [{ up: null, ask: tidy(a.name) }];
  for (const n of names) {
    const I = who.flatMap((x, i) => (x === n ? [i] : [])),
      total = I.reduce((s, i) => s + (Number.isFinite(p.num![i]!) ? p.num![i]! / by : I.length === 1 ? 1 : NaN), 0);
    if (!(Math.abs(total - 1) < 0.006)) return null;
    const k = nodes.push({ up: 0, is: cap(n), ...(I.length > 1 ? { ask: tidy(b.name) } : { worth: w.num![I[0]!]! }), chance: 1 }) - 1;
    if (I.length > 1) for (const i of I) nodes.push({ up: k, is: tidy(b.raw[i] ?? ""), chance: p.num![i]! / by, worth: w.num![i]! });
  }
  return nodes.some((n) => n.worth !== undefined && !Number.isFinite(n.worth))
    ? null
    : {
        nodes,
        money: true,
        ...(w.unit
          ? { unit: w.unit }
          : /\(([\u00a3$\u20ac][kKmM]?)\)/.test(w.name)
            ? { unit: /\(([\u00a3$\u20ac][kKmM]?)\)/.exec(w.name)![1]! }
            : {}),
        dp: w.dp,
        table: t.id,
        notes: ["An average is each amount multiplied by its chance, added up."],
      };
}

const memo = new WeakMap<Material, Map<string, Forest>>();
function all(m: Material): Map<string, Forest> {
  const had = memo.get(m);
  if (had) return had;
  const out = new Map<string, Forest>(),
    text = m.wrote ?? m.text;
  memo.set(m, out);
  const real = m.tables.filter((t) => !t.made);
  for (const t of real) {
    let f: Forest | null = choices(t);
    if (f && sound({ ...f, nodes: f.nodes }) === null && f.nodes.length < 5) f = null;
    f = f ?? sound(hung(t)) ?? sound(ruled(t)) ?? sound(stepped(t, text));
    if (f) out.set(t.id, f);
  }
  const print = sound(rpart(m.text)) ?? sound(sklearn(m.text));
  if (print && real[0] && !out.size) out.set(real[0].id, print);
  return out;
}
export type Grove = { set: NonNullable<Recipe["set"]>; says: string; found: Forest };
export function readForks(t: Table, m: Material): Grove[] {
  if (t.made) return [];
  const f = all(m).get(t.id);
  if (!f) return [];
  const ends = f.nodes.filter((_, i) => !f.nodes.some((n) => n.up === i)).length;
  return [
    {
      set: { src: "forks" },
      found: f,
      says: f.money
        ? `a tree of choices, the chance of each outcome and what it would be worth`
        : `a decision tree: how many went each way, ${f.hit ? `and the share ${f.hit}` : "with a count"} at ${ends} ends`,
    },
  ];
}

export function buildForks(form: Form, q: Forest, told: Told, t: Table, m: Material): Made {
  if (q.ask) return { miss: "the branches don't add up", ask: q.ask };
  const K = q.nodes,
    ids = K.map((_, i) => `N${i + 1}`),
    some = (k: keyof Fork) => K.some((n) => n[k] !== undefined),
    said =
      q.hit ??
      (told.measure && !/\s.*\s.*\s/.test(told.measure)
        ? told.measure.toLowerCase().replace(/^(?:share|rate|number|percentage) (?:who |that |of )?/, "")
        : "yes"),
    who =
      q.who ??
      (told.rowsAre && !/\b(?:nodes?|rows?|groups?|branch\w*|lea(?:f|ves)|ends|rules?|splits?)\b/i.test(told.rowsAre)
        ? told.rowsAre.toLowerCase()
        : undefined);
  const data = {
    rows: K.length,
    cols: [
      groups("node", ids, ids),
      groups(
        "up",
        K.map((n) => (n.up === null ? null : ids[n.up]!)),
        ids,
      ),
      groups(
        "is",
        K.map((n) => n.is ?? null),
      ),
      groups(
        "ask",
        K.map((n) => n.ask ?? null),
      ),
      ...(q.money
        ? [
            made(
              "chance",
              K.map((n) => (n.chance === undefined ? null : Math.round(n.chance * 1e5) / 1e3)),
              1,
              "%",
            ),
            made(
              "worth",
              K.map((n) => n.worth ?? null),
              q.dp,
              q.unit,
            ),
          ]
        : [
            made(
              "n",
              K.map((n) => n.n ?? null),
            ),
            ...(some("hit")
              ? [
                  made(
                    "hit",
                    K.map((n) => n.hit ?? null),
                  ),
                ]
              : []),
          ]),
    ],
  };
  const from = q.table ? t : ({ ...t, notes: [], from: { kind: "typed", file: "" } } as unknown as Table);
  return finish(
    form,
    {
      t: from,
      data,
      names: {
        row: "group",
        rows: "groups",
        name: "Group",
        node: "Group",
        up: "From",
        is: "Answer",
        ask: "Question",
        n: "How many",
        hit: cap(said),
        chance: "Chance",
        worth: "Worth",
      },
      y: [q.money ? "worth" : "n"],
      by: "node",
      set: { forks: true, money: q.money, who: who ?? "" },
      notes: q.notes,
    },
    told,
    m.wrote ?? m.text,
  );
}
