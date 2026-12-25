import { centreSaid } from "./centre";
import { echoes, elsewhere, leans, picksOut, thingOf, unseen, type Picked } from "./named";
import { FORM_RULES, FORMS, PLOT_LIMITS, RecipeSchema, isForm, type CheckId, type Form, type Pick, type Recipe } from "./recipe";
import type { Settled } from "./card";
import { creditOf, type Cond, type F } from "./facts";
import {
  asSmall,
  colOf,
  compose,
  distinctOf,
  fits,
  gapCol,
  leastRows,
  markOf,
  nameless,
  rowsIn,
  statedOf,
  tableOf,
  visible,
  wordCount,
  type Graph,
  type Titled,
  type View,
  type Words,
} from "./choose";
import { cap, few, ownWords } from "./simple";
import { levelOf, linesOf, namesLine } from "./lines";
import { readable } from "./say";
import { aboutWhich, bareSet, rowsBehind, shareNames } from "./halves";
import { book, plainName, plainNumber, squash, withUnit } from "./num";
import { nullWords, tame, type Said } from "./text";
import { clauses, guess, wrap } from "@/components/graphs/draw/text";
import { found } from "./found";
export { found };
import { borneOut, causes, claim, moves, stems, unmoved } from "./claims";
import { countsItself, eventRow, sinceThat } from "./placed";
import { many } from "./reader";
import { along, counted, typedCells } from "./beside";
import { has, type Col, type Table } from "./table";
import { canBeRow, single } from "./reader";
import { whenOf } from "./when";
import { fewClaims } from "./ends";
import { countsFor } from "./asked";
import { claimsCause, softened, uncompared, withoutNumber } from "./soft";
import { race } from "./race";
import { given, once, otherSide, overcounts, shareNote } from "./once";
import { plusMinus } from "./called";
import { allBut, aside, farRow } from "./apart";
import { giver, notItsName, testsAnother, withoutIt, undrawn } from "./whose";
import { bothSides, outOfSight, sidesOf } from "./sides";
import { believable } from "./trust";
import { finding, steady } from "./finding";
import { tiedTitle } from "./typed-title";

/**
 * The model's answer, checked in the order recipe.ts lists. Each check passes, repairs, or hands
 * over to the engine's own choice. Nothing the model writes reaches the page unless it passed.
 */
export type Miss = { id: CheckId; what: string };
export type Outcome = {
  graph: Graph | null;
  /** The answer's own title didn't stand and code wrote one, so the model is still worth asking again. */ lostTitle?: boolean;
  origin: Recipe["origin"] | "none";
  misses: Miss[];
  /** At most three, in plain words, for the person. */ questions: string[];
  /** Nothing in the write-up agrees with what the graph shows, so the person must look before it is published. */ unsure?: boolean;
  /** At most three small graphs to pick from, when nothing in the write-up points at one. */ options?: Graph[];
  /** The person's own sentence about what is drawn, when the title was lost: something to start the title's box with. */ suggest?: string;
};

/** Quote marks and brackets a small model wraps round a whole value, taken off: `""` is empty and `"Site"` is Site. */
const PAIRS: Record<string, string> = book({ '"': '"', "'": "'", "\u201c": "\u201d", "\u2018": "\u2019", "`": "`", "[": "]", "(": ")" });
export function bare(s: string): string {
  let t = s.trim();
  for (let k = 0; k < 4 && t.length > 1; k++) {
    const end = PAIRS[t[0]!];
    if (!end || t[t.length - 1] !== end || t.slice(1, -1).includes(t[0]!) || t.slice(1, -1).includes(end)) break;
    t = t.slice(1, -1).trim();
  }
  return /^["'\u201c\u201d]+$|^(null|n\/a)$/i.test(t) ? "" : t;
}

/** Any JSON to the answer's shape. An unknown form, or a field of the wrong kind, reads as nothing chosen there. */
export function repairPick(raw: unknown): { pick: Pick; bent: boolean } {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v.replace(/^[^{]*/, "").replace(/[^}]*$/, ""));
    } catch {
      v = null;
    }
  }
  if (v && typeof v === "object" && "graph" in v && typeof (v as { graph: unknown }).graph === "object") v = (v as { graph: unknown }).graph;
  const o = (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>,
    str = (k: string) => (typeof o[k] === "string" ? bare(o[k] as string).slice(0, 400) : ""),
    list = (k: string, n: number) =>
      (Array.isArray(o[k]) ? (o[k] as unknown[]) : typeof o[k] === "string" && o[k] ? [o[k]] : [])
        .filter((q): q is string => typeof q === "string")
        .map(bare)
        .filter(Boolean)
        .slice(0, n)
        .map((q) => q.slice(0, 80));
  const f = str("form").toLowerCase(),
    none = !isForm(f),
    view = /^\W*(V\d{1,2})\b/i.exec(str("view"))?.[1]?.toUpperCase();
  return {
    pick: {
      ...(view ? { view } : {}),
      form: none ? "none" : (f as Form),
      table: str("table"),
      x: str("x"),
      y: list("y", 12),
      by: str("by"),
      mark: str("mark").replace(/[{}]/g, ""),
      also: list("also", 4).map((q) => q.replace(/[{}]/g, "")),
      title: str("title"),
      note: str("note"),
      tested: str("tested"),
      line: str("line"),
      names: list("names", 14),
    },
    bent: none && f !== "none" && !(view && !f),
  };
}

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, "");
function near(a: string, b: string): boolean {
  // within two letters, for names of five letters or more
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 2) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]! <= 2;
}
function findCol(t: Table, name: string): { name: string; bent: boolean } | null {
  if (!name) return { name: "", bent: false };
  const exact = t.cols.find((c) => c.name === name);
  if (exact) return { name: exact.name, bent: false };
  const loose = t.cols.filter((c) => flat(c.name) === flat(name));
  if (loose.length === 1) return { name: loose[0]!.name, bent: true };
  const close = t.cols.filter((c) => near(flat(c.name), flat(name)));
  return close.length === 1 ? { name: close[0]!.name, bent: true } : null;
}

/** "14" and "22" given for columns are two cells of the row called North, so the columns are the two they stand in. A number the card calls by an id is read the same way. */
function fromCells(m: Settled, t: Table, pick: Pick): boolean {
  const val = (q: string) => {
      const id = q.replace(/[{}]/g, "").toUpperCase(),
        s = m.sid(id),
        f = s ? undefined : m.facts.find((k) => k.id === id);
      return s ? s.text : (f?.text ?? q);
    },
    digits = (q: string) =>
      /^[^\d]{0,3}[-+\u2212]?\d[\d,]*(?:\.\d+)?\s*\S{0,8}$/.test(q.trim())
        ? Number(/[-\u2212]?\d[\d,]*(?:\.\d+)?/.exec(q)![0].replace(/,/g, "").replace("\u2212", "-"))
        : NaN;
  if (!pick.y.length || pick.y.some((q) => findCol(t, q))) return false;
  const want = pick.y.map((q) => digits(val(q)));
  if (want.some((q) => !Number.isFinite(q))) return false;
  const nums = t.cols.filter((c) => c.num && !c.made && c.type !== "date" && c.type !== "order"),
    names = t.cols.filter((c) => !c.num && !c.made && (c.type === "label" || c.levels)),
    said = [pick.by, pick.x].filter((q) => q && !findCol(t, q)),
    got: { i: number; cols: Col[] }[] = [];
  for (let i = 0; i < Math.min(t.n, 5000); i++) {
    const cols: Col[] = [];
    for (const w of want) {
      const c = nums.find((q) => !cols.includes(q) && has(q, i) && q.num![i] === w);
      if (c) cols.push(c);
    }
    if (cols.length === want.length) got.push({ i, cols });
  }
  const by = got.filter((g) => said.some((q) => names.some((c) => flat(c.raw[g.i] ?? "") === flat(q)))),
    title = got.filter((g) => names.some((c) => (c.raw[g.i] ?? "").length > 1 && pick.title.toLowerCase().includes(c.raw[g.i]!.toLowerCase()))),
    pool = by.length ? by : title.length ? title : got,
    sets = new Set(
      pool.map((g) =>
        g.cols
          .map((c) => c.name)
          .sort()
          .join("|"),
      ),
    );
  if (sets.size !== 1) return false;
  const cols = pool[0]!.cols,
    thing = names.find((c) => said.some((q) => c.raw.some((r) => flat(r) === flat(q)))) ?? names[0];
  // In the file's own order, so the earlier of a before and an after stays the first.
  const order = cols.map((c) => c.name).sort((a, b) => t.cols.findIndex((c) => c.name === a) - t.cols.findIndex((c) => c.name === b));
  if (pick.names.length) {
    const old = [pick.x, ...pick.y, pick.by].filter(Boolean),
      at = (n: string) => pick.names[old.indexOf(n)] ?? "",
      back = order.map((n) => at(pick.y[cols.findIndex((c) => c.name === n)]!));
    pick.names = [...back, ...pick.names.slice(pick.x && !findCol(t, pick.x) ? pick.y.length + 1 : pick.y.length)];
  }
  pick.y = order;
  if (pick.x && !findCol(t, pick.x)) pick.x = "";
  if (thing && (!pick.by || !findCol(t, pick.by))) pick.by = thing.name;
  return true;
}

/** What a column named wrongly must have been: the one the engine's own views put in that place beside the other columns. */
function mend(m: Settled, t: Table, form: Form, slot: "x" | "y", rest: { x?: string; y: string[] }): string | null {
  const like = m.views.filter(
    (v) => v.table === t.id && (slot === "x" ? !!v.x && rest.y.length > 0 && v.y[0] === rest.y[0] : v.y.length === 1 && (!rest.x || v.x === rest.x)),
  );
  const v = like.find((q) => q.form === form) ?? (slot === "y" ? like[0] : undefined);
  return (slot === "x" ? v?.x : v?.y[0]) ?? null;
}

/**
 * A column of rates, one a row, averages to something else than the write-up's rate over all of them: 73.9% against
 * 74.2%. Where the title gives the write-up's own and the two counts behind the column are in the table, the counts
 * are drawn, so the lines stand where the title says. Changes `pick` in place, and only when every number has its twin.
 */
function pooled(m: Settled, pick: Pick) {
  const t = m.tables.find((q) => q.id.toLowerCase() === pick.table.toLowerCase()),
    y = t && pick.y.length === 1 ? findCol(t, pick.y[0]!)?.name : undefined,
    c = t && y ? colOf(t, y) : undefined;
  if (!t || !c?.num || c.unit !== "%" || !["time", "shares"].includes(pick.form)) return;
  const here = m.facts.filter((f) => f.table === t.id),
    words = `${pick.title} ${pick.note}`,
    said = slotsOf(pick.title)
      .map((id) => m.sid(id))
      .filter((q): q is Said => !!q);
  const own = here.find((f) => f.kind === "share" && f.conds.length > 0 && f.meets.some((h) => said.includes(h.s)));
  if (!own || here.some((f) => f.cols[0] === y && f.meets.some((h) => said.includes(h.s)))) return;
  const [a, b] = [own.cols[0]!, own.cols[1]!],
    A = colOf(t, a),
    B = colOf(t, b);
  if (!A?.num || !B?.num) return;
  const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(A, i) && has(B, i) && has(c, i) && B.num![i]! > 0);
  if (rows.length < 4 || !rows.every((i) => Math.abs((100 * A.num![i]!) / B.num![i]! - c.num![i]!) <= 0.51)) return;
  const at = (f: F) => JSON.stringify(f.conds),
    of2 = (f: F) => f.cols[0] === a && f.cols[1] === b,
    twin = (f: F) =>
      here.find(
        (q) =>
          of2(q) &&
          (f.kind === "mean" || f.kind === "median"
            ? q.kind === "share" && at(q) === at(f)
            : q.kind === f.kind && !!f.parts && q.parts?.length === f.parts.length && q.parts.every((p, i) => at(p) === at(f.parts![i]!))),
      );
  const ids = [...new Set([pick.mark.toUpperCase(), ...slotsOf(words)])].filter((id) => here.some((f) => f.id === id && f.cols[0] === y)),
    to = new Map(ids.map((id) => [id, twin(here.find((f) => f.id === id)!)?.id]));
  if ([...to.values()].some((q) => !q)) return;
  const swap = (q: string) => q.replace(/\{(F\d+)\}/g, (w, id: string) => (to.has(id) ? `{${to.get(id)}}` : w));
  Object.assign(pick, {
    form: "shares",
    y: [a, b],
    mark: to.get(pick.mark.toUpperCase()) ?? pick.mark,
    title: swap(pick.title),
    note: swap(pick.note),
    also: [],
    names: pick.names.length > 1 ? [pick.names[0]!, "", "", ...pick.names.slice(2)] : pick.names,
  });
}

export function choose(
  m: Settled,
  raw?: unknown,
  /** One of several measures asked for: the title may be about the ones left out. */ cut = false,
): Outcome {
  const misses: Miss[] = [],
    miss = (id: CheckId, what: string) => misses.push({ id, what });
  if (raw === undefined) return byCode(m, misses);
  const { pick, bent } = repairPick(raw),
    byCode2 = () => byCode(m, misses, pick);
  // A ready view named by its id brings its own columns. A fact that isn't about them goes with the columns the answer names.
  const ready = m.ready.find((_, i) => pick.view === `V${i + 1}`);
  if (pick.view && !ready && !pick.y.length) {
    miss("column", `there is no view ${pick.view}`);
    return byCode2();
  }
  if (ready) {
    const f = m.facts.find((q) => q.id === pick.mark.toUpperCase()),
      fits2 =
        !f ||
        (f.table === ready.table &&
          (visible(m, ready).includes(f) ||
            visible(m, { ...ready, only: f.conds.filter((c) => ![ready.x, ready.by, ...ready.y].includes(c.col)) }).includes(f)));
    if (fits2 || !pick.y.length || pick.form === "none") {
      if (!fits2 || !pick.mark) pick.mark = ready.mark?.id ?? "";
      Object.assign(pick, { form: ready.form, table: ready.table, x: ready.x ?? "", y: ready.y, by: ready.by ?? "" });
    }
  }
  if (bent) {
    miss("shape", "the answer wasn't one of the forms");
    return byCode2();
  }
  pooled(m, pick);
  if (pick.form === "none") {
    miss("none", "the model saw no graph");
    return byCode(m, misses);
  }

  if (pick.form === "few") {
    const sid = (q: string) => m.sid(q.replace(/[{}]/g, "").toUpperCase()),
      given = pick.y.map(sid).filter((s): s is Said => !!s),
      over2 = sidesOf(pick.title),
      swap = over2 && outOfSight(pick.title, pick.names) ? bothSides(m, over2, given) : null;
    // The title sets two things against each other and one of them wasn't asked for: the write-up's own number for each is drawn.
    if (swap) {
      misses.push({ id: "also", what: "the numbers for both sides of the title were drawn" });
      const gap =
          given.length === 2 && !given.includes(swap[0]) && Math.abs(Math.abs(given[0]!.value - given[1]!.value) - Math.abs(swap[0].value)) < 1e-6,
        scale = pick.names[given.length];
      pick.names = [
        over2!.a,
        over2!.b,
        ...(scale ? [gap ? `Difference in ${scale.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}` : scale] : []),
      ];
      pick.mark = m.ids(swap[0]);
      pick.y = swap.map(m.ids);
    }
    // "No breakdowns" beside a number that says nothing of them: the write-up's own number for that case takes its place.
    const moved = new Set<string>(),
      right =
        swap ??
        given
          .map((s, i) => {
            const q = pick.names[i] ? withoutIt(m, s, pick.names[i]!, given) : null;
            if (q) {
              misses.push({ id: "words", what: `"${tame(pick.names[i]!)}" is said of ${q.text} and not of ${s.text}` });
              moved.add(m.ids(q));
              if (sid(pick.mark) === s) pick.mark = m.ids(q);
            }
            return q ?? s;
          })
          .filter((s, i, l) => l.indexOf(s) === i);
    const asked = right,
      bare = bareSet(m, asked, sid(pick.mark)),
      behind = rowsBehind(m, bare.set, bare.mark);
    // Two big numbers are for a report with no rows. Where a table holds the rows, they are drawn, with the numbers marked on them.
    if (behind) {
      const over = shareNames(m, bare.set, pick.names)?.scale,
        y = behind.v.y.length === 1 && over ? [over] : [];
      misses.push({ id: "also", what: "the rows behind these numbers were drawn" });
      return finish(m, { ...pick, names: y }, behind.v, behind.f, undefined, [], misses, y.length ? [behind.v.y[0]!] : []);
    }
    const g = few(m, bare.set, bare.mark ? m.ids(bare.mark) : pick.mark);
    if (!g) {
      miss("column", "the stated numbers named aren't in the card");
      return byCode2();
    }
    const w = words(
      m,
      pick,
      null,
      g.recipe.y.map((id) => m.sid(id)!),
      misses,
    );
    g.recipe.origin = misses.length ? "ai-repaired" : "ai";
    if (w.title) g.recipe.title = w.title;
    if (w.note) g.recipe.note = w.note;
    if (w.tested) g.recipe.tested = w.tested;
    // One name for each number, in order, and one more for what is measured.
    const drawn = g.recipe.y.map((id) => m.sid(id)!),
      called = shareNames(m, drawn, pick.names);
    if (
      called &&
      drawn.length === 2 &&
      !swap &&
      !moved.size &&
      called.each.every((n, i) => notItsName(m, drawn[i]!, n)) &&
      called.each.every((n, i) => !notItsName(m, drawn[1 - i]!, n))
    )
      called.each.reverse();
    const each = called?.each.map((n, i) => {
      if (!swap && !moved.has(m.ids(drawn[i]!)) && notItsName(m, drawn[i]!, n)) {
        misses.push({ id: "words", what: `"${tame(n)}" isn't what ${drawn[i]!.text} is` });
        g.recipe.origin = "ai-repaired";
        return giver(drawn[i]!) ?? g.recipe.names[g.recipe.y[i]!]!;
      }
      return goodName(n, m);
    });
    if (each?.every(Boolean) && new Set(each).size === each.length)
      g.recipe.y.forEach((id, i) => {
        g.recipe.names[id] = each[i]!;
      });
    const over =
      called?.scale &&
      (swap && /^Difference in /.test(called.scale)
        ? goodName(called.scale.slice(14), m) && called.scale.length <= PLOT_LIMITS.nameChars
          ? called.scale
          : "Difference"
        : goodName(called.scale, m));
    if (over) g.recipe.names.scale = over;
    if (g.recipe.tested && testsAnother(m, g.recipe.tested, drawn)) {
      misses.push({ id: "words", what: "tested: about a number that isn't drawn" });
      delete g.recipe.tested;
    }
    if (w.title && drawn.length > 1) {
      const two = sidesOf(w.title),
        k = Math.max(
          aboutWhich(
            m,
            drawn,
            g.recipe.y.map((id) => g.recipe.names[id]!),
            w.title,
          ),
          two
            ? aboutWhich(
                m,
                drawn,
                g.recipe.y.map((id) => g.recipe.names[id]!),
                two.a,
              )
            : -1,
        );
      if (k >= 0) g.recipe.mark = g.recipe.y[k]!;
      else {
        delete g.recipe.mark;
        g.recipe.strong = "";
      }
    }
    {
      const gone = w.title && outOfSight(w.title, [...Object.values(g.recipe.names), g.recipe.note ?? ""]);
      if (gone) {
        const c = few(m, bare.set, bare.mark ? m.ids(bare.mark) : pick.mark)!;
        misses.push({ id: "words", what: `title: "${gone}" isn't drawn` });
        g.recipe.title = c.recipe.title;
        g.recipe.origin = "ai-repaired";
      }
    }
    if (
      g.recipe.note &&
      (leans(g.recipe.note, []) ||
        unseen(g.recipe.note, Object.values(g.recipe.names), false, false) ||
        echoes(g.recipe.note, Object.values(g.recipe.names), true))
    ) {
      misses.push({ id: "words", what: "note: says what can't be seen, or what is there already" });
      delete g.recipe.note;
    }
    return done(m, g, misses, []);
  }

  const only1 = new Set([...m.views.map((v) => v.table), ...m.shown.map((f) => f.table)]);
  let t = m.tables.find((q) => q.id.toLowerCase() === pick.table.toLowerCase());
  // A table named wrongly is the one that holds every column named.
  if (!t) {
    const holds = m.tables.filter((q) => pick.y.length && [pick.x, ...pick.y].every((n) => findCol(q, n)));
    t = holds.length === 1 ? holds[0] : only1.size === 1 ? tableOf(m, [...only1][0]!) : undefined;
    miss("table", `there is no table ${tame(pick.table).slice(0, 20)}`);
    if (!t) return byCode2();
  }
  // A wide table is drawn turned round, so its columns are the thing, when, and the value.
  if (t.turnedInto) t = tableOf(m, t.turnedInto) ?? t;
  // A before and an after for several rows a place: the table with one row a place is the one drawn.
  if (t.foldedInto) {
    const q = tableOf(m, t.foldedInto),
      ys = pick.y.map((n) => findCol(t!, n)?.name);
    if (q && ys.length && ys.every((n) => n && q.cols.some((c) => c.name === n))) {
      t = q.turnedInto ? (tableOf(m, q.turnedInto) ?? q) : q;
      if (t === q) {
        const by = findCol(q, pick.by);
        pick.by = by?.name ?? q.cols[0]!.name;
        pick.x = "";
      }
    }
  }
  // A column split by itself says nothing. How many rows gave each answer does.
  {
    const y = pick.y.length === 1 ? findCol(t, pick.y[0]!)?.name : undefined,
      c = colOf(t, y),
      on = colOf(t, c?.tests?.on ?? y),
      split = [pick.x, pick.by].map((n) => findCol(t!, n)?.name).filter(Boolean);
    if (c && !c.num && c.levels && on && !on.num && on.levels && split.length && split.every((n) => n === y || n === on.name)) {
      const q = countsFor(m, t, on.name);
      if (q) {
        miss("fit", `"${tame(on.name).slice(0, 40)}" was split by itself, so its answers are counted`);
        t = q;
        // The answer the title speaks of is the one marked.
        const said = ` ${pick.title.toLowerCase()} `,
          lead = [...q.cols[0]!.levels!]
            .sort((a, b) => b.length - a.length)
            .find((l) => new RegExp(`\\b${l.toLowerCase().replace(/[^\w\s]/g, "\\$&")}\\b`).test(said)),
          f = lead ? m.facts.find((k) => k.table === q.id && k.kind === "value" && k.conds.length === 1 && k.conds[0]!.value === lead) : undefined;
        Object.assign(pick, { form: "marks", x: "", y: [q.cols[1]!.name], by: q.cols[0]!.name, names: [], ...(f ? { mark: f.id } : {}) });
      }
    }
  }
  const table = t;
  if (!t.turned && fromCells(m, t, pick)) miss("column", "cells of one row were given for columns, so their columns are drawn");
  if (t.turned) {
    const { thing, when, value } = t.turned;
    // The names came in the order of the wide table's columns, so each follows its own column round. "July" names the month asked for, and not what was measured.
    if (pick.y.length < 2 && pick.names.length) {
      const old = [pick.x, ...pick.y, pick.by].filter((n) => n && !/^none$/i.test(n)),
        of = (n: string) => pick.names[old.findIndex((q) => flat(q) === flat(n))] ?? "",
        row = pick.names[old.length] ?? "";
      pick.names = [
        of(when),
        of(value) || (pick.y[0] && flat(pick.y[0]) !== flat(thing) && !whenOf(of(pick.y[0]).replace(/,.*$/, "")) ? of(pick.y[0]) : ""),
        of(thing),
        row,
      ];
    } else if (pick.names.length > 4) pick.names = [];
    pick.x = when;
    pick.by = thing;
    pick.y = [value];
  }
  const asked = [pick.x, ...pick.y, pick.by].map((n) => (/^none$/i.test(n) && !findCol(table, n) ? "" : n)),
    got = asked.map((n) => findCol(table, n)),
    last = asked.length - 1;
  if (got.some((g) => g?.bent)) miss("column", "a column's name was put right");
  // One wrong field is mended and the rest of the answer kept. The split can simply go.
  let x = got[0]?.name,
    by = got[last]?.name;
  const ys = got
    .slice(1, last)
    .filter((g) => g?.name)
    .map((g) => g!.name);
  if (!got[last]) {
    miss("column", `no column called "${tame(pick.by).slice(0, 40)}" to split by`);
    by = "";
  }
  if (!got[0]) {
    const q = mend(m, table, pick.form, "x", { y: ys });
    miss("column", `no column called "${tame(pick.x).slice(0, 40)}"`);
    if (q === null && FORM_RULES[pick.form].x.min) return byCode2();
    x = q ?? "";
  }
  if (got.slice(1, last).some((g) => !g)) {
    miss(
      "column",
      `no column called ${asked
        .slice(1, last)
        .filter((_, i) => !got[i + 1])
        .map((q) => `"${tame(q).slice(0, 40)}"`)
        .join(", ")}`,
    );
    if (!ys.length) {
      const q = mend(m, table, pick.form, "y", { x, y: [] });
      if (!q) return byCode2();
      ys.push(q);
    }
  }
  let v: View = { form: pick.form, table: table.id, ...(x ? { x } : {}), y: ys, ...(by ? { by } : {}), only: [], score: 0 };

  // Shares are drawn over the groups, so groups named as the split and nothing across are the groups to draw them over.
  if (v.form === "shares" && !v.x && v.by) {
    const q = { ...v, x: v.by, by: undefined };
    if (!fits(table, q)) v = q;
  }
  v = asSmall(m, table, v);
  // Two columns of one measure asked for as one row of dots: each row's own change shows both, where half the pair would show neither.
  if (!v.small && v.y.length === 2 && ["marks", "nothing", "tail"].includes(v.form)) {
    const d = gapCol(table, v);
    if (d && !fits(table, { ...v, form: "marks", y: [d], x: undefined })) {
      miss("fit", "two columns, drawn as each one's own change");
      v = { ...v, form: "marks", y: [d], x: undefined };
      // The words give the two averages, so the change is marked at its average too.
      const saids = [pick.mark, ...slotsOf(pick.title)].map((id) => m.sid(id.toUpperCase())),
        avg = m.facts.find((f) => f.table === table.id && f.kind === "mean" && f.cols[0] === d && !f.conds.length);
      if (
        avg &&
        m.facts.some(
          (f) => f.table === table.id && f.kind === "mean" && !f.conds.length && f.cols[0] !== d && f.meets.some((h) => saids.includes(h.s)),
        )
      )
        pick.mark = avg.id;
    }
  }
  const wrong = fits(table, v);
  if (wrong) {
    miss("fit", wrong);
    const bare = v.by ? { ...v, by: undefined } : null,
      r = bare && !fits(table, bare) ? bare : refit(table, v);
    if (!r) return byCode2();
    v = asSmall(m, table, r);
  }
  // A before-and-after column beside its own run says nothing the cut line doesn't, so the run is drawn whole and cut there.
  const split = colOf(table, v.by),
    run = colOf(table, v.x);
  if (!v.small && (v.form === "time" || v.form === "shares") && split?.spans && run?.num && inOrder(table, split, run)) {
    const whole = { ...v, by: undefined, ...(split.spans.on === run.name ? {} : { stage: split.name }) };
    if (!fits(table, whole)) v = whole;
  }
  // Ten readings at every stop are columns of dots with their averages joined, which is what the step is between.
  if (
    !v.small &&
    v.form === "time" &&
    v.y.length === 1 &&
    !v.by &&
    run?.num &&
    run.type !== "date" &&
    rowsIn(table, v).length >= 2.5 * distinctOf(run, table) &&
    !fits(table, { ...v, form: "cloud" })
  )
    v = { ...v, form: "cloud" };
  // The marked fact may be about a slice the columns don't show: then only that slice is drawn.
  const picked = m.facts.find((f) => f.id === pick.mark.toUpperCase()),
    said = m.sid(pick.mark.toUpperCase());
  let mark = picked && slice(m, table, v, picked),
    statedMark: Said | undefined;
  if (!mark && said) {
    mark =
      [...m.facts]
        .filter((f) => f.table === table.id && f.meets.some((h) => h.s === said))
        .sort((a, b) => creditOf(b) - creditOf(a))
        .map((f) => slice(m, table, v, f))
        .find((q) => q) ?? null;
    // "80% of them" is one group's share, when only one group has it.
    if (!mark && v.form === "shares" && said.unit === "%") {
      const own = visible(m, { ...v, only: [] }).filter(
        (f) =>
          f.kind === "share" &&
          !f.conds.some((c) => c.col === v.y[0] && !/^(?:yes|y|true|1)$/i.test(c.value)) &&
          Math.abs(f.value - said.value) < 0.5 * 10 ** -said.dp + 1e-9,
      );
      if (own.length === 1) mark = slice(m, table, v, own[0]!);
    }
    if (!mark) statedMark = said;
  }
  if (mark) v = { ...v, only: mark.only };
  let n = rowsIn(table, v).length;
  for (let k = 0; k < 4 && n < leastRows(v); k++) {
    miss("small", `${n} rows are too few for "${v.form}"`);
    const small = FORM_RULES[v.form].small;
    // The rows behind a few averages say more than the averages, so the engine's own graph comes before loose numbers.
    if (!small || small === "few") {
      const before = [...misses],
        c = byCode2();
      if (c.graph && !c.unsure && (!said || prints(m, c.graph, said))) return c;
      // The engine's own graph is of something else, so the write-up's own numbers are shown instead.
      if (c.graph && !c.unsure) {
        const b = bySimple(m, before, pick);
        return b.graph && prints(m, b.graph, said!) ? b : c;
      }
      const s = simpleFrom(m, v);
      return s ? done(m, s, misses, []) : c;
    }
    const next = refit(table, { ...v, form: small });
    if (!next) return byCode2();
    v = { ...next, only: v.only };
    n = rowsIn(table, v).length;
  }
  // Dates and nothing else: "most came after it" is counted here, and what is counted is the part picked out.
  if (v.form === "dated" && v.x) {
    const s = sinceThat(m, table, v.x, pick.title, (q) =>
      q.replace(/\{([FS]\d+)\}/g, (_, id: string) => (m.sid(id) ?? m.facts.find((f) => f.id === id))?.text ?? ""),
    );
    if (s && "bad" in s) {
      if (eventRow(table, v.x, pick.title) < 0) {
        miss("claim", `title: ${s.bad}`);
        pick.title = "";
      }
    } else if (s && s.value > 0) {
      const txt = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10),
        f: F = {
          id: `F${m.facts.length + 1}`,
          kind: "count",
          table: table.id,
          cols: [v.x],
          conds: [s.back ? { col: v.x, op: "<=", value: txt(s.to) } : { col: v.x, op: ">=", value: txt(s.from) }],
          value: s.value,
          text: String(s.value),
          of: s.of,
          from: "all",
          n: s.of,
          meets: [],
          pull: 0.5,
          words: `${many(table.rowName)} ${s.said}`,
        };
      f.where = f.conds.map((c) => `${c.col} ${c.op} ${c.value}`).join(" and ");
      // The run of dates already picked out is kept where it is the same ones.
      if (!mark || mark.f.kind !== "count" || mark.f.value !== s.value) {
        m.facts.push(f);
        mark = { f, only: v.only };
      }
      statedMark = undefined;
      if (s.title !== pick.title) {
        miss("claim", "one of the dates counted is the day itself, so the title says from that day on");
        pick.title = s.title;
      }
    }
    if (!mark && !statedMark && !markOf(m, v)) {
      const all = m.facts.find((f) => f.table === table.id && f.kind === "rows");
      if (all) {
        miss("mark", "nothing was marked");
        mark = { f: all, only: v.only };
      }
    }
  }
  // Groups the write-up joins, "a large garden or bigger", are picked out on the split asked for, with every group still there.
  if (!mark && !statedMark && v.form === "shares" && !markOf(m, v)) {
    const f = m.facts.find(
      (q) => q.table === table.id && q.kind === "share" && q.meets.length > 0 && q.conds.some((c) => colOf(table, c.col)?.from === v.x),
    );
    if (f) {
      mark = slice(m, table, v, f);
      if (mark) miss("mark", "nothing was marked");
    }
  }
  if (!mark && !statedMark) {
    const f = titled(m, table, v, pick.title) ?? markOf(m, v);
    miss("mark", pick.mark ? `${tame(pick.mark).slice(0, 12)} isn't about these columns` : "nothing was marked");
    if (!f) {
      const c = byCode2(),
        q = c.graph ? undefined : (cut || pick.y.length > 1) && v.form === "time" ? undefined : plainest(m, v, pick.title);
      if (!q) return c;
      mark = { f: q, only: v.only };
    } else mark = { f, only: v.only };
  }
  let fact = mark?.f;

  if (fact) {
    const stand = standsFor(m, table, v, fact);
    if (stand) {
      miss("centre", stand.why);
      fact = stand.f;
      if (!fact) return byCode2();
    }
  }
  const summary = table.from.kind === "doc-table" && !table.made && table.n < 10,
    behind = m.views.find(
      (q) =>
        q.table !== table.id &&
        q.mark?.meets.some((h) => fact?.meets.some((k) => k.s === h.s)) &&
        !(tableOf(m, q.table)!.from.kind === "doc-table" && tableOf(m, q.table)!.n < 10),
    );
  if (summary && !v.small && v.form !== "shares" && behind) {
    miss("centre", "averages were chosen where the rows behind them are in a file");
    return byCode2();
  }

  if (v.form === "nothing" && !(fact && unmoved(m, v, fact))) {
    miss("claim", "the rows do differ, so the graph can't say nothing changed");
    v = { ...v, form: v.x ? "cloud" : "marks" };
    if (fits(table, v)) return byCode2();
  }
  const also: F[] = [];
  for (const id of pick.also.slice(0, 4)) {
    const f = m.facts.find((q) => q.id === id.toUpperCase());
    if (f && f.kind !== "rows" && f !== fact && !also.includes(f) && f.n >= 6 && !v.small && f.table === table.id && also.length < PLOT_LIMITS.also) {
      if (!shownIn(m, v, f)) also.push(f);
    } else if (f ? f !== fact : !m.sid(id.toUpperCase())) miss("also", `${tame(id).slice(0, 12)} left off`);
  }

  return finish(
    m,
    pick,
    v,
    fact,
    statedMark,
    also,
    misses,
    asked.map((q, i) => (q ? (got[i]?.name ?? null) : "")).filter((q) => q !== ""),
  );
}
/** Nothing the write-up says meets these columns, and they can be drawn all the same: the biggest of the shares is the one picked out, as it would be by eye. */
function plainest(m: Settled, v: View, title = ""): F | undefined {
  // Two groups whose averages come out the same: that they do is what there is to see.
  if (v.form === "marks" && v.by && !v.small) {
    const l = visible(m, v);
    return (
      l.find((f) => f.kind === "diff" && f.over === v.by && f.unclear) ?? l.find((f) => f.kind === "mean" && f.conds.some((c) => c.col === v.by))
    );
  }
  // One reading along a clock, and no number of the write-up's is one the file holds: its highest is what the eye goes to, or its lowest where the title says it fell.
  if (v.form === "time" && !v.by && v.y.length === 1 && !v.only.length) {
    const f = m.facts.filter((q) => q.table === v.table && q.cols[0] === v.y[0] && !q.conds.length),
      low1 = /\b(?:fell|falls?|dropped|drops?|below|under|lowest|coldest|least|dipped|dips?)\b/i.test(title);
    return f.find((q) => q.kind === (low1 ? "min" : "max"));
  }
  if (v.form !== "shares") return undefined;
  const y = colOf(tableOf(m, v.table)!, v.y[0]),
    yes = y?.levels?.find((l) => /^yes$/i.test(l)) ?? y?.levels?.at(-1);
  return visible(m, v)
    .filter((f) => f.kind === "share" && f.conds.some((c) => c.col === v.x) && f.conds.some((c) => c.col === v.y[0] && c.value === yes))
    .sort((a, b) => b.value - a.value)[0];
}
/** The words held against the view, then the view with the words that passed. Whatever the drawing had to become, each keeps its place as long as it is still true of it. */
export function finish(
  m: Settled,
  pick: Pick,
  v: View,
  fact: F | undefined,
  statedMark: Said | undefined,
  also: F[],
  misses: Miss[],
  named: (string | null)[],
  origin: "ai" | "code" = "ai",
  questions: string[] = [],
  unsure = false,
): Outcome {
  const table = tableOf(m, v.table)!,
    run = colOf(table, v.x);
  // The smallest of a cloud may be the row that stands apart from its line. That row is then left out of the line, and the picture says so.
  if (fact) fact = farRow(m, v, fact)?.row ?? fact;
  const w = words(m, pick, fact ? { v, f: fact } : null, statedMark ? [statedMark] : [], misses, v);
  if (fact && (v.form === "time" || (v.form === "shares" && run?.num)) && !v.small && run) {
    const q = restage(m, table, v, run, fact, w);
    if (q) {
      v = { ...v, stage: q.stage };
      fact = q.fact;
      w.note = q.note;
    }
  }
  if (w.title) {
    const t = table,
      seen = [v.x, v.by, ...v.y, v.stage]
        .filter((n): n is string => !!n)
        .flatMap((n) => {
          const c = colOf(t, n);
          return [n, ...(c?.levels ?? (c && !c.num ? c.raw : []))];
        }),
      line = levelOf(m, v, fact),
      gone = outOfSight(w.title, [
        ...seen,
        ...pick.names.map((n) => tame(n)),
        t.rowName,
        line?.name ?? "",
        ...v.only.map((c) => c.value),
        ...(fact?.conds.map((c) => c.value) ?? []),
      ]);
    if (gone) {
      misses.push({ id: "words", what: `title: "${gone}" isn't drawn` });
      w.title = undefined;
    }
  }
  // The picture picks out what the title is about, whichever number was sent as the mark.
  const claimed = fact,
    pick2: Picked =
      !w.title && !w.note && origin === "ai" && v.small === "names" && !pick.mark && misses.some((q) => q.what === "nothing was marked")
        ? {}
        : w.title
          ? picksOut(m, v, fact, w.title, w.note)
          : { f: fact, ...(v.form === "nothing" && v.by && !w.note ? { strong: "" } : {}) };
  fact = pick2.f;
  if (w.note && fact && repeats(m, v, w.note, fact)) w.note = undefined;
  if (w.note) {
    const said = aside(m, v, w.note, fact);
    if (said !== w.note) misses.push({ id: "words", what: said ? "note: said as what is left out" : "note: hangs on something that isn't there" });
    w.note = said ?? undefined;
  }
  if (w.note) {
    const said = once(m, v, w.note);
    if (said !== w.note) misses.push({ id: "words", what: "note: its number is beside the mark already" });
    w.note = said ?? undefined;
  }
  if (w.note) {
    const why = badNote(m, v, w.note, pick2, pick, w.title ?? "");
    if (why) {
      misses.push({ id: "words", what: `note: ${why}` });
      w.note = undefined;
    }
  }
  if (w.title && fact) w.note = given(m, v, w.title, fact) ?? w.note;
  if (w.title && !w.note) w.note = otherSide(m, v, w.title) ?? undefined;
  if (w.title && !w.note && fact) w.note = shareNote(m, v, w.title, fact) ?? undefined;
  if (w.title && !w.note && fact && !v.small && (v.form === "marks" || v.form === "cloud") && !v.by) {
    const q = ownNote(m, v, fact, w.title);
    if (q) {
      w.note = q.note;
      fact = q.f;
    }
  }
  // Names come in the order the columns were asked for, so each goes to the column asked for in its place.
  const names: Record<string, string> = {};
  pick.names.slice(0, named.length + 1).forEach((q, i) => {
    const ok = goodName(q, m),
      col = named[i];
    if (i >= named.length && (table.rowSaid || table.summary || table.few || (ok && !canBeRow(table, ok, m.sentences)))) return;
    if (ok && col && table.cols.some((c) => c.name !== col && flat(c.name) === flat(ok))) return;
    if (ok && col !== null && !loses(ok, col)) names[col ?? "row"] = i < named.length ? ok : ok.toLowerCase();
  });
  const lost = nameless(table, [v.x, ...v.y, v.by]).filter((c) => !names[c]);
  if (lost.length && origin === "ai") {
    misses.push({ id: "column", what: `"${lost[0]}" has no heading, and the answer didn't say what it is` });
    return byCode(m, misses);
  }
  const first = linesOf(m)[0],
    line = pick.line ? goodLine(pick.line, m) : "";
  if (line === null) misses.push({ id: "words", what: "line: not the write-up's own words" });
  const itsName = line && first ? namesLine(line, first) : true;
  if (line && !itsName) misses.push({ id: "words", what: "line: a name for something else" });
  const plainDates = v.form === "dated" && fact?.kind === "rows";
  if (plainDates) fact = undefined;
  // The model's words made it a graph of the model's as much as of the code's.
  const kept = origin === "ai" || !!(w.title || w.note || w.tested),
    by = kept ? ("ai" as const) : ("code" as const);
  const made = w.title || statedMark ? null : finding(m, v, fact, compose(m, v, { mark: fact, origin: by, ids: m.ids }).recipe.centre);
  const g = compose(m, v, {
    mark: fact,
    statedMark: fact ? undefined : statedMark,
    ...((w.title || plainDates) && !fact && !statedMark ? { bare: true } : {}),
    ...(pick2.strong !== undefined ? { strong: pick2.strong } : {}),
    also,
    origin: by,
    ids: m.ids,
    line: line && first && itsName ? { key: first.key, name: line } : undefined,
    words: { title: w.title ?? made?.title ?? "", note: w.note, tested: w.tested, names },
  });
  g.recipe.origin = by === "code" ? "code" : misses.length || origin === "code" ? "ai-repaired" : "ai";
  const itself = w.title ? countsItself(m, w.title, { v, f: (fact ?? claimed)! }, fact ?? claimed) : null;
  if (itself) g.recipe.notes = [itself, ...(g.recipe.notes ?? [])];
  const o = done(
    m,
    g,
    misses,
    [...(w.title || made ? [] : [TITLE_ASK]), ...disagree(m, v, w.used), ...questions].slice(0, PLOT_LIMITS.questions),
    unsure,
    fact,
  );
  if (made && pick.title.trim()) o.lostTitle = true;
  return w.title ? o : withOwn(m, v, fact, o);
}
/** Why a note can't stand on this graph: it may say only what can be seen, at the place it points to. */
function badNote(m: Settled, v: View, note: string, p: Picked, pick: Pick, title: string): string | null {
  const t = tableOf(m, v.table)!,
    col = thingOf(t, v),
    c = colOf(t, col),
    levels = c ? (c.levels ?? [...new Set(c.raw)]) : [],
    line = levelOf(m, v, p.f),
    axes = [...v.y, v.x, v.by]
      .filter((n): n is string => !!n)
      .flatMap((n) => [n, plainName(n)])
      .concat(pick.names.map((n) => tame(n)));
  if (leans(note, [...axes, t.rowName])) return "leans on a number it doesn't give";
  if (
    unseen(
      note,
      [...levels, ...axes, ...(m.tables.length && colOf(t, v.x)?.spans ? (colOf(t, v.x)!.levels ?? []) : [])],
      !!line,
      !v.small && ["marks", "nothing", "cloud", "time"].includes(v.form),
    )
  )
    return "compares with something the graph doesn't pick out";
  if (
    v.form !== "few" &&
    slotsOf(note).some((id) => {
      const s = m.sid(id);
      return !!s && undrawn(m, v, s, line?.said);
    })
  )
    return "a number none of these marks has";
  if (echoes(note, [...levels, ...axes, ...(line ? [line.name, pick.line] : [])], !!v.small)) return "repeats a label";
  return elsewhere(m, v, note, p, title) ? "is about another mark" : null;
}
/** What a person is asked when a graph has only a label over it. */
export const TITLE_ASK = "What does this show? One line, in your own words.";
/** The person's own sentence about these rows, where one stands up, to start the title's box with. */
function withOwn(m: Settled, v: View, f: F | undefined, o: Outcome): Outcome {
  const q = own(m, v, f);
  return q && o.graph
    ? {
        ...o,
        suggest: q.title.replace(/\{([FS]\d+)\}/g, (_, id: string) => {
          const x = m.facts.find((y) => y.id === id) ?? m.sid(id);
          return x ? ("kind" in x ? x.text : withUnit(x.text, x.unit && !x.text.includes(x.unit) ? x.unit : undefined)) : "";
        }),
      }
    : o;
}
/** The run is cut where the title's own numbers are. When the title gives the average of a stretch and the marked jump was cut another way, the jump is the same step between the stretches the title talks about, so every number in the words can be read off the lines. */
function restage(
  m: Settled,
  t: Table,
  v: View,
  x: Col,
  mark: F,
  w: { title?: string; note?: string },
): { stage: string; fact: F; note?: string } | null {
  const had = v.stage ?? mark.conds.find((c) => colOf(t, c.col)?.spans)?.col ?? mark.over;
  if (!had) return null;
  const about = (id: string, c: Col) =>
    m.facts.some(
      (f) =>
        f.table === t.id &&
        f.conds.length === 1 &&
        f.conds[0]!.col === c.name &&
        ["mean", "median", "share"].includes(f.kind) &&
        (f.id === id || f.meets.some((h) => m.ids(h.s) === id)),
    );
  const ids = slotsOf(w.title ?? ""),
    stage = t.cols.find((c) => c.name !== had && c.spans?.on === x.name && ids.some((id) => about(id, c)));
  if (!stage || ids.some((id) => about(id, colOf(t, had)!))) return null;
  const a = stage.levels![0]!,
    b = stage.levels![1]!,
    twin = m.facts.find(
      (f) =>
        f.table === t.id &&
        f.kind === mark.kind &&
        f.cols[0] === mark.cols[0] &&
        f.parts?.length === 2 &&
        f.parts.every((p) => p.conds.length === 1 && p.conds[0]!.col === stage.name) &&
        f.parts.some((p) => p.conds[0]!.value === a) &&
        f.parts.some((p) => p.conds[0]!.value === b) &&
        Math.sign(f.value) === Math.sign(mark.value),
    );
  const same = mark.parts?.length === 2 && twin && mark.parts.some((p) => twin.parts!.some((q) => q.n === p.n && q.value === p.value));
  if (!same) return null;
  return { stage: stage.name, fact: twin, note: w.note?.replaceAll(`{${mark.id}}`, `{${twin.id}}`) };
}
/** Every level of a stage column holds one unbroken stretch of the run. */
function inOrder(t: Table, c: Col, x: Col): boolean {
  const at = new Map<number, number>(),
    o = Array.from({ length: t.n }, (_, i) => i)
      .filter((i) => has(x, i) && (c.lv?.[i] ?? -1) >= 0)
      .sort((a, b) => x.num![a]! - x.num![b]!);
  let changes = 0;
  for (let k = 0; k < o.length; k++) {
    const v = x.num![o[k]!]!,
      l = c.lv![o[k]!]!;
    if (at.has(v) && at.get(v) !== l) return false;
    at.set(v, l);
    if (k && c.lv![o[k - 1]!] !== l) changes++;
  }
  return o.length > 0 && changes < c.levels!.length;
}
/** "42 of 64 were slower": when the title already gives the size and no note stands, the write-up's own count of how many went that way is the thing to pick out. */
function ownNote(m: Settled, v: View, mark: F, title: string): { f: F; note: string } | null {
  if (
    ![...m.said].some(
      (s) =>
        title.includes(`{${m.ids(s)}}`) &&
        (mark.meets.some((h) => h.s === s) ||
          (s.of === undefined && Math.abs(Math.abs(s.value) - Math.abs(mark.value)) <= Math.abs(mark.value) * 0.05)),
    ) &&
    !title.includes(`{${mark.id}}`)
  )
    return null;
  for (const f of visible(m, v)
    .filter((q) => q.kind === "count" && q.of !== undefined && q.conds.length === 1)
    .sort((a, b) => creditOf(b) - creditOf(a)))
    for (const h of f.meets)
      for (const q of h.s.where) {
        if (q.wary || q.under === "table") continue;
        const rest = new RegExp(
          `\\b${h.s.text} of (?:the |my )?${f.of}\\s+((?:people |students )?(?:were|was|had|went|got|did|took|found|rose|fell)\\b[^,.;:()]*)`,
          "i",
        )
          .exec(q.text)?.[1]
          ?.replace(/\s+(?:and|but|while|whereas)\b.*$/i, "")
          .trim();
        const note = rest && `{${f.id}} ${tame(rest)}`;
        if (note && wordCount(note) <= PLOT_LIMITS.noteWords + 2 && !claim(m, note, { v, f }, [f], [])) return { f, note };
      }
  return null;
}
/** What the main graph already prints or shows needs no small graph beside it. */
const shownIn = (m: Settled, v: View, f: F) =>
  visible(m, { ...v, only: [] }).includes(f) ||
  visible(m, v).includes(f) ||
  (["link", "slope", "fit"].includes(f.kind) && v.form === "cloud" && f.cols[0] === v.y[0] && f.cols[1] === v.x);
/** A note that tells the reader about the drawing, or repeats a count printed beside its own row, adds nothing. */
function repeats(m: Settled, v: View, note: string, mark?: F): boolean {
  if (/\b(dots?|markers?|mean marked|median marked|bars?|axis|plotted|graph|chart|each point|one point)\b/i.test(note)) return true;
  const ids = slotsOf(note);
  if (v.form !== "shares" || ids.length !== 1) return false;
  const s = m.sid(ids[0]!),
    f = m.facts.find((q) => q.id === ids[0]) ?? visible(m, v).find((q) => s && q.of !== undefined && q.value === s.value && q.of === s.of);
  return !!f && f !== mark && f.kind === "count" && !/[,;]/.test(note);
}

/** The first form these same columns do suit. A group column sent as x is what `marks` calls by, and the other way about. */
function refit(t: Table, v: View): View | null {
  const x = v.x,
    by = v.by,
    y = v.y,
    tries: View[] = [];
  const add = (form: Form, q: Partial<View>) => tries.push({ form, table: v.table, y, only: [], score: 0, ...q });
  for (const form of [v.form, "marks", "time", "cloud", "shares", "spreads", "dated"] as Form[]) {
    add(form, { x, by });
    add(form, { by: by ?? x });
    add(form, { x: by, by: x });
    if (y.length === 1 && !x) add(form, { x: by });
    if (!y.length && x) add(form, { x, y: [], by });
    if (y.length > 1) add(form, { y: y.slice(0, 1), by: by ?? x });
  }
  return tries.find((q) => !fits(t, q)) ?? null;
}
/** Whether a fact can be shown on these columns, and the one slice it needs when it is about part of the rows. */
function slice(m: Settled, t: Table, v: View, f: F): { f: F; only: Cond[] } | null {
  if (f.table !== t.id) return null;
  const here = new Set([v.x, ...v.y, v.by]),
    alias = (n: string) => {
      const c = colOf(t, n);
      return (
        here.has(n) ||
        (v.small === "pair" && n === gapCol(t, v)) ||
        (v.form === "shares" && !!c?.from && c.from === v.x) ||
        (c?.spans && c.spans.on === v.x) ||
        t.cols.some((q) => q.tests?.on === n && here.has(q.name))
      );
    };
  const only = f.conds.filter((c) => !alias(c.col)),
    q = { ...v, only };
  // A step from one place to the next is about these columns whichever way the rows are drawn.
  const step = f.kind === "change" && !!v.x && f.cols[0] === v.y[0] && f.cols[1] === v.x && ["time", "cloud"].includes(v.form);
  // The last two groups together are two of the groups drawn, so every group stays and the two are picked out.
  const joint = v.form === "shares" && !only.length && f.kind === "share" && f.conds.some((c) => colOf(t, c.col)?.from === v.x);
  return visible(m, q).includes(f) || joint || (step && !only.some((c) => c.col !== v.x)) || (f.kind === "rows" && !only.length)
    ? { f, only: step ? [] : only }
    : null;
}

/** A mean that sits outside the middle half of its own rows describes none of them, so it isn't the number to pick out. */
function standsFor(m: Settled, t: Table, v: View, f: F): { why: string; f?: F } | null {
  const means = [f, ...(f.parts ?? [])].filter((q) => q.kind === "mean" && !q.cols[0]!.includes(" minus ") && q.n >= 20);
  const off = means.find((q) => {
    const rows = rowsIn(t, { y: [q.cols[0]!], only: q.conds })
        .map((i) => colOf(t, q.cols[0]!)!.num![i]!)
        .sort((a, b) => a - b),
      at = (p: number) => rows[Math.floor((rows.length - 1) * p)]!;
    return rows.length > 19 && (q.value > at(0.75) || q.value < at(0.25));
  });
  if (!off) return null;
  const vis = visible(m, v),
    pool = vis.length && v.form === "marks" ? visible(m, { ...v, form: "spreads" }).concat(vis) : vis,
    sib = pool.filter(
      (q) =>
        (q.kind === "p95" || q.kind === "median" || q.parts?.some((p) => p.kind === "p95" || p.kind === "median")) &&
        q.cols[0] === f.cols[0] &&
        (f.parts ? !!q.parts : !q.parts),
    ),
    best =
      sib.sort((a, b) => creditOf(b) - creditOf(a) || Number(b.parts?.[0].kind === "p95") - Number(a.parts?.[0].kind === "p95"))[0] ??
      pool.filter((q) => q.kind === "p95" || q.kind === "median").sort((a, b) => creditOf(b) - creditOf(a))[0];
  return { why: `the mean, ${off.text}, is outside the middle half of its own rows`, f: best };
}

/* ---------------- the words ---------------- */

const LINK = /https?:|www\.|\b[\w.-]+@[\w-]+\.\w|<\/?\w|\]\(|\b[\w-]+\.(com|co|org|net|io|uk|ai)\b/i;
const NUMBER_WORDS = book({
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  hundred: 100,
  thousand: 1000,
});
export function numbersIn(s: string): Set<string> {
  const out = new Set<string>();
  for (const m of s.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+/g)) out.add(String(Number(m[0].replace(/,/g, ""))));
  return out;
}
/** "Twenty-four" and 24 are one number. */
const inDigits = (s: string) =>
  s.replace(
    /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ](one|two|three|four|five|six|seven|eight|nine)\b/gi,
    (_, a: string, b: string) =>
      String(
        { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }[a.toLowerCase()]! +
          (NUMBER_WORDS[b.toLowerCase()] ?? 1),
      ),
  );
const cache = new WeakMap<object, Set<string>>();
const material = (m: Settled) => {
  let s = cache.get(m);
  if (!s) {
    s = numbersIn(m.text);
    for (const w of m.text.toLowerCase().matchAll(/\b[a-z]+\b/g)) if (NUMBER_WORDS[w[0]]) s.add(String(NUMBER_WORDS[w[0]]));
    for (const n of numbersIn(inDigits(m.text))) s.add(n);
    cache.set(m, s);
  }
  return s;
};

/** "In five years", where a table runs from 2018 to 2023, is read off its first and last rows. Six, counting both ends, is fair too. */
function spanOut(m: Settled, s: string): string {
  return s.replace(
    /\b((?:in|over|across|within|after|through|for)\s+(?:the\s+|these\s+|its\s+|just\s+|only\s+)?)(\d+|[a-z]+)(\s+(years?|months?|terms?|weeks?|days?))\b/gi,
    (all, a: string, n: string, tail: string, unit: string) => {
      const k = NUMBER_WORDS[n.toLowerCase()] ?? Number(n),
        u = unit.toLowerCase().replace(/s$/, "");
      if (!Number.isFinite(k)) return all;
      const fits = m.tables.some((t) =>
        t.cols.some((c) => {
          if (!c.num) return false;
          const say = c.type === "date" ? c.grain : (c.say ?? c.name).toLowerCase().replace(/[^a-z].*$/, "");
          if (say !== u) return false;
          const v = [...c.num].filter((x, i) => t.keep[i] === 1 && Number.isFinite(x));
          if (v.length < 2) return false;
          const gap = Math.max(...v) - Math.min(...v),
            len = c.type === "date" ? Math.round(gap / (u === "year" ? 365.25 : u === "month" ? 30.44 : u === "week" ? 7 : 1)) : gap;
          return len === k || len + 1 === k;
        }),
      );
      return fits ? `${a}${tail}` : all;
    },
  );
}
/** "Eight weeks", "five clubs over three years": how many rows, groups or dated columns a table has is there to be counted. */
function sizesOut(m: Settled, s: string): string {
  return s.replace(
    /(?<![\w.])(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)((?:\s+(?!over|in|at|on|for|of|and|from)[a-z]+)?\s+([a-z]{3,}))\b/gi,
    (all, n: string, tail: string, noun: string) => {
      const k = NUMBER_WORDS[n.toLowerCase()] ?? Number(n),
        last = noun.toLowerCase(),
        base = single(last),
        first = tail.trim().split(/\s+/)[0]!.toLowerCase();
      if (!Number.isFinite(k) || k < 2) return all;
      const one = ({ monthly: "month", weekly: "week", yearly: "year", daily: "day" } as Record<string, string>)[first] ?? (base || single(first));
      if (!one) return all;
      const has2 = m.tables.some(
        (t) =>
          !t.made &&
          ((t.keep.reduce((a, q) => a + q, 0) === k &&
            (t.rowName.toLowerCase().split(" ").pop() === one ||
              t.cols.some((c) => !c.num && c.type === "label" && plainName(c.name).toLowerCase() === one) ||
              t.cols.some(
                (c) =>
                  (c.type === "order" || c.type === "date") &&
                  ((c.grain === "time" ? "" : c.grain) === one || plainName(c.name).toLowerCase() === one),
              ))) ||
            t.cols.some((c) => c.levels?.length === k && plainName(c.name).toLowerCase() === one) ||
            t.cols.filter((c) => c.num && !c.made && whenOf(c.name)?.kind.toLowerCase() === one).length === k),
      );
      return has2 ? tail : all;
    },
  );
}
/** "In four years", where the sentences the drawn numbers stand in run from 2019 to 2023. */
const yearsOut = (s: string, stated: Said[]) => {
  const y = stated.flatMap((q) => q.where.flatMap((w) => [...w.text.matchAll(/\b(?:19|20)\d\d\b/g)].map((k) => Number(k[0])))),
    gap = y.length ? Math.max(...y) - Math.min(...y) : 0;
  return s.replace(/\b(in|over|within|after) (\d+|[a-z]+) years\b/gi, (all, a: string, n: string) =>
    gap > 0 && (NUMBER_WORDS[n.toLowerCase()] ?? Number(n)) === gap ? `${a} years` : all,
  );
};
/** Numbers typed in digits or as words that the material doesn't hold. */
/** Whether it names something the rows do: "den" and "Q3" are as good as a longer word. */
const cellsOf = (t: Table) =>
  t.cols.flatMap((c) => [c.name, ...(c.levels ?? (c.type === "label" || c.type === "order" ? [...new Set(c.raw.slice(0, 60))] : []))]);
const namesOne = (m: Settled, s: string) =>
  m.tables.some((t) =>
    cellsOf(t).some((n) => /[a-z]{2}/i.test(n) && new RegExp(`(?<![\\w])${n.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "i").test(s)),
  );
/** "Ward 12 was the calmest": a name with a number in it, written out in full, is a name. */
const namedOut = (m: Settled, s: string) => {
  let q = s;
  for (const t of m.tables)
    for (const c of t.cols)
      if (c.type === "label" || (c.levels && !c.num))
        for (const n of c.levels ?? c.raw.slice(0, 60))
          if (/[a-z]{2}/i.test(n) && /\d/.test(n))
            q = q.replace(new RegExp(`(?<![\\w])${n.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "gi"), " ");
  return q;
};
/** "Peaked in Q3": a letter and a number together are a name when a cell or a heading is that name. */
const codesOut = (m: Settled, given: string) =>
  namedOut(m, given).replace(/\b[a-z]{1,3}\d{1,3}\b/gi, (w) =>
    m.tables.some((t) => cellsOf(t).some((n) => n.trim().toLowerCase() === w.toLowerCase())) ? " " : w,
  );
export function madeUp(m: Settled, given: string, stated: Said[] = []): string[] {
  const s = inDigits(given),
    t = yearsOut(
      sizesOut(
        m,
        spanOut(
          m,
          codesOut(m, s)
            .replace(/\{[FS]\d+\}/g, " ")
            .replace(/\bone in (?:every )?[a-z]+\b/gi, " "),
        ),
      ),
      stated,
    ),
    ok = material(m),
    bad = [...numbersIn(t)].filter((n) => !ok.has(n));
  // "41 ms" isn't in the material because somebody was P41: a number with a unit has to have been written with it.
  for (const w of t.matchAll(
    /(?<![\w.])([£$€]?)(\d[\d,]*(?:\.\d+)?)\s?(ms|s|min|mins|h|hours?|minutes?|seconds?|%|per cent|points?|mm|cm|m|km|g|kg|N|MPa|°C|°|p|times|people|students|percentage)(?![\w])/g,
  )) {
    const n = w[2]!,
      u = w[3]!.replace(/^per cent$/, "%"),
      near = new RegExp(
        `(?<![\\w.])${n.replace(".", "\\.")}\\s?(?:${u === "%" ? "%|per cent" : `${u.replace(/s$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`})`,
        "i",
      );
    if (ok.has(n) && !near.test(m.text) && !m.said.some((x) => x.text === n || x.text.replace(/\s/g, "") === `${n}${u}`)) bad.push(w[0].trim());
  }
  for (const w of t
    .toLowerCase()
    .matchAll(
      /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand)\b(?! times (?:as|the|more|less|longer|higher)\b)/g,
    ))
    if (!ok.has(String(NUMBER_WORDS[w[1]!]))) bad.push(w[1]!);
  return bad;
}
const slotsOf = (s: string) => [...s.matchAll(/\{([^{}]*)\}/g)].map((q) => q[1]!.trim());

/** Words of the method, not of the finding. A title is said aloud to somebody who wasn't there. */
export const UNSAID =
  /\b(?:correlat\w*|r[\s-]?squared|percentiles?|medians?|(?:in)?significan(?:t|tly|ce)|coefficients?|AUC|ROC)\b|\bR[²2](?![\w])|\b[pr]\s*[=<>≤]\s*(?=[\d.{−-])/i;
type Checked = { title?: string; note?: string; tested?: string; used: Said[] };
function words(m: Settled, pick: Pick, at: { v: View; f: F } | null, stated: Said[], misses: Miss[], drawn?: View): Checked {
  const out: Checked = { used: [...stated] };
  const test = (field: "title" | "note" | "tested", limit: number, given?: string): string | undefined => {
    let s = given ?? tame2(pick[field]);
    if (field === "tested" && wordCount(s) > limit) s = shorter(s, limit);
    if (!s) {
      if (field === "title") misses.push({ id: "words", what: "no title" });
      return undefined;
    }
    const fail = (id: CheckId, what: string) => {
      misses.push({ id, what: `${field}: ${what}` });
      return undefined;
    };
    if (LINK.test(pick[field])) return fail("words", "holds a link or markup");
    if (wordCount(s) > limit && !(field === "title" && wordCount(s) <= PLOT_LIMITS.titleMost && twoLines(printed(m, s))))
      return fail("words", `is ${wordCount(s)} words, over ${limit}`);
    if (field === "title" && (/\?/.test(s) || wordCount(s) < 3)) return fail("words", "is a question or a label");
    // With nobody to compare with, or something else changed too, "made" becomes "after".
    if (field === "title" && uncompared(m)) {
      const c = claimsCause(s);
      if (c) {
        const q = softened(s, m.text);
        if (!q) return fail("claim", `"${c}" claims a cause, and the write-up says nothing was compared`);
        misses.push({ id: "claim", what: `cause: "${c}" is said as what came after, since the write-up compares it with nothing` });
        s = q;
      }
    }
    const stiff = field === "title" && UNSAID.exec(s);
    if (stiff) return fail("words", `says "${stiff[0].trim()}", which nobody would say aloud`);
    if (field === "title") {
      const said = stems(
        `${m.text} ${m.tables.map((t) => t.cols.map((c) => `${c.name} ${c.type === "label" || c.levels ? c.raw.slice(0, 60).join(" ") : ""}`).join(" ")).join(" ")}`,
      );
      if (
        ![...stems(s.replace(/\{[FS]\d+\}/g, " "))].some((w) => said.has(w) || [...said].some((q) => q.startsWith(w) || w.startsWith(q))) &&
        !numbersIn(s.replace(/\{[FS]\d+\}/g, " ")).size &&
        !namesOne(m, s)
      )
        return fail("words", "shares no word with the write-up");
    }
    const ids = slotsOf(s),
      vals = ids.map((id) => m.facts.find((f) => f.id === id) ?? m.sid(id));
    if (vals.some((q) => !q) || /[{}]/.test(s.replace(/\{[FS]\d+\}/g, "")))
      return fail("slots", `${ids.filter((_, i) => !vals[i]).join(", ") || "a brace"} isn't in the card`);
    // A count taken off the rows, and one row's own two readings, are in the material though nobody wrote them down.
    const sums = counted(m, s, at),
      cells = typedCells(m, s, at) ?? along(m, s, at),
      judged = !at && stated.length ? fewClaims(m, s, stated, shareNames(m, stated, pick.names)?.each ?? []) : null,
      own2 = at?.v.form === "dated" && at.f.kind === "count" ? new Set([at.f.value, at.f.of].map((n) => String(n))) : null,
      bad = madeUp(m, s, stated).filter(
        (q) =>
          !own2?.has(String(NUMBER_WORDS[q] ?? q)) &&
          !(judged && !judged.bad && new RegExp(`\\b${q}\\b`, "i").test(judged.text)) &&
          !(sums?.ok && new RegExp(`\\b${q}\\b`, "i").test(sums.text)) &&
          !(cells?.ok && cells.nums.includes(q)),
      );
    if (bad.length) return fail("digits", `${bad.join(", ")} isn't in the material`);
    const facts = vals.filter((q): q is F => !!q && "kind" in q),
      saids = vals.filter((q): q is Said => !!q && !("kind" in q));
    // A number in the words must be one the graph is about: any other tells a different story from the picture.
    if (field !== "tested" && at && facts.some((f) => f.table !== at.v.table)) return fail("slots", "a number from another table");
    if (field !== "tested" && at && saids.some((q) => foreign(m, at.v, q))) return fail("slots", "a number from another table");
    const off = at && facts.map((f) => standsFor(m, tableOf(m, f.table)!, at.v, f)).find(Boolean);
    if (off) return fail("centre", off.why);
    // Lines side by side: who overtook whom, who rose most and which way each went are read off the lines.
    const run =
      field !== "tested" && drawn
        ? (allBut(m, drawn, s) ??
          race(
            m,
            tableOf(m, drawn.table)!,
            drawn,
            s.replace(/\{([FS]\d+)\}/g, (_, id: string) => (m.facts.find((f) => f.id === id) ?? m.sid(id))?.text ?? ""),
          ))
        : null;
    if (typeof run === "string") return fail("claim", run);
    const more = field === "tested" && drawn ? overcounts(m, drawn, s) : null;
    if (more) return fail("claim", more);
    const over =
      run === 1 || (run === true && !/\{|\d/.test(s.replace(/\b(?:19|20)\d\d\b/g, "")))
        ? null
        : field === "tested"
          ? causes(s) && "claims a cause or a proof"
          : (judged?.bad ?? claim(m, judged && !judged.bad ? judged.rest : s, at, facts, saids));
    if (over) return fail("claim", over);
    out.used.push(...saids);
    // "Fell by −54%" says it twice: beside a word for a fall, the size prints without its sign.
    const ways = new Set(moves(s).map((q) => q.way));
    return ways.has(-1) && !ways.has(1)
      ? facts
          .filter(
            (f) =>
              f.value < 0 &&
              (f.parts ||
                f.kind === "slope" ||
                f.kind === "change" ||
                (f.kind === "value" &&
                  (/ minus | change$/.test(f.cols[0] ?? "") ||
                    new RegExp(`\\b(?:lost|loses?|losing|loss of|down|fell by|dropped by)\\b(?:(?!\\bto\\b)[^{])*\\{${f.id}\\}`, "i").test(s)))),
          )
          .reduce((t, f) => t.replaceAll(`{${f.id}}`, `{${size(m, f).id}}`), s)
      : s;
  };
  out.title = test("title", PLOT_LIMITS.titleWords);
  // A true title with one wrong number in it keeps its words. The number goes, and what is left is held against the rows again.
  if (!out.title) {
    const last = misses.at(-1),
      was = tame2(pick.title),
      bare = last && /^title: /.test(last.what) && ["slots", "digits", "claim", "centre"].includes(last.id) ? withoutNumber(was) : null;
    if (bare) {
      const n = misses.length,
        kept = test("title", PLOT_LIMITS.titleWords, bare);
      if (kept && ((drawn && race(m, tableOf(m, drawn.table)!, drawn, kept) === true) || borneOut(m, kept, at))) {
        out.title = kept;
        last!.what = last!.what.replace(/^title: /, "number left out of the title: ");
      } else misses.splice(n);
    }
  }
  if (out.title) out.title = cap(out.title.replace(/\.$/, ""));
  out.note = test("note", PLOT_LIMITS.noteWords);
  out.tested = test("tested", PLOT_LIMITS.testedWords);
  return out;
}
/** A cell of another table: "388 pots" over a graph of rates. */
const foreign = (m: Settled, v: View, s: Said) => {
  if (!s.cell) return false;
  const own = m.tables.findIndex((t) => t.id === v.table);
  return !s.where.some((w) => w.under !== "table") && undrawn(m, v, s, undefined, true) && own >= 0;
};
/** The words with their numbers in, near enough to measure. */
const printed = (m: Settled, s: string) =>
  s.replace(/\{([FS]\d+)\}/g, (_, id: string) => {
    const f = m.facts.find((q) => q.id === id),
      q = f ? undefined : m.sid(id);
    return f?.text ?? (q ? withUnit(q.text.replace(/%$/, ""), q.unit) : "");
  });
/** Whether a title stands on two lines of a 340px screen, in the size and the face it is set in there. */
const PHONE = 340,
  SIZE = 24,
  TIGHT = -0.03;
const face = guess(1);
export const twoLines = (s: string) => wrap(s, PHONE, SIZE, "f", (t, z, w) => face(t, z, w) / 1.06 + t.length * z * TIGHT).length <= 2;
function size(m: Settled, f: F): F {
  const words = `size of ${f.id}`,
    had = m.facts.find((q) => q.words === words);
  if (had) return had;
  const g: F = {
    ...f,
    id: `F${m.facts.length + 1}`,
    value: Math.abs(f.value),
    text: f.text.replace(/^[\u2212-]/, ""),
    words,
    meets: [],
    parts: undefined,
    sizeOf: f,
    pull: 0,
  };
  m.facts.push(g);
  return g;
}
/** A test line that runs long keeps its first clauses. What it drops may not turn the sense of what stays. */
const shorter = (s: string, limit: number) => clauses(s).find((t) => wordCount(t) <= limit) ?? s;
const tame2 = (s: string) => squash(s.replace(/[<>`]/g, " ").replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " "));

/** A name may be shorter than the heading, but thousands of loans can't become loans. */
const loses = (name: string, heading?: string) => {
  const big = /\((?:in )?(hundreds|thousands|millions|billions|'?000s|k|bn)\)/i.exec(heading ?? "")?.[1];
  return !!big && !/hundred|thousand|million|billion|000|\bbn\b|\bk\b/i.test(name);
};
function goodName(n: string, m: Settled): string | null {
  const s = tame(n).slice(0, PLOT_LIMITS.nameChars + 1);
  if (!s || s.length > PLOT_LIMITS.nameChars || LINK.test(n) || causes(s) || s.split(" ").length > PLOT_LIMITS.nameWords + 1) return null;
  const heads = numbersIn(m.tables.flatMap((t) => t.cols.map((c) => c.name)).join(" ")),
    ok = material(m);
  return [...numbersIn(s)].every((q) => ok.has(q) || heads.has(q)) ? s : null;
}
/** The model's name for the card's first line: at most four words, no numbers, and at least one longer word that the write-up uses. */
export function goodLine(n: string, m: Settled): string | null {
  const s = cap(tame(n).replace(/[.:]$/, "")),
    said = stems(m.text),
    mine = [...stems(s)];
  return !s ||
    LINK.test(n) ||
    /\d/.test(s) ||
    /[{}]/.test(n) ||
    s.length > PLOT_LIMITS.nameChars ||
    wordCount(s) > PLOT_LIMITS.nameWords ||
    causes(s) ||
    /\b(doubl|trebl|tripl|halv|quadrupl)\w*|\btimes\b/i.test(s) ||
    !mine.some((w) => said.has(w))
    ? null
    : s;
}
/** A stated number in the words that the file gives differently: the person is asked which is right. */
function disagree(m: Settled, v: View, used: Said[]): string[] {
  const out: string[] = [];
  for (const s of used) {
    if (s.figs < 2 || m.facts.some((f) => f.meets.some((h) => h.s === s))) continue;
    const low = s.where[0]!.low,
      kind = /\b(average|averaged|mean)\b/.test(low) ? "mean" : /\bmedian\b/.test(low) ? "median" : null;
    if (!kind) continue;
    const f = visible(m, v).find(
      (q) =>
        q.kind === kind &&
        q.unit === s.unit &&
        q.conds.length > 0 &&
        q.conds.every((c) => low.includes(c.value.toLowerCase().split(",")[0]!)) &&
        Math.abs(q.value - s.value) > Math.abs(s.value) * 0.02,
    );
    if (f) out.push(`The write-up says ${s.text} and the file gives ${f.text} for the same thing. Which is right?`);
  }
  return out.slice(0, 1);
}

/* ---------------- the rungs below ---------------- */

/** The person's own sentence as the title, where it is short, holds the marked figures and stands up to the same checks. */
function own(m: Settled, v: View, f?: F): Titled | undefined {
  // With three groups or more, a sentence about one of them alone tells less than the graph does.
  const many = (colOf(tableOf(m, v.table)!, v.by)?.levels?.length ?? 0) > 2;
  const q =
    f &&
    ownWords(
      m,
      visible(m, v),
      f,
      (s, facts, saids) =>
        !UNSAID.test(s) && (!many || facts.length > 1) && (v.form !== "nothing" || nullWords(s)) && !claim(m, s, { v, f }, facts, saids),
    );
  // "p95" is a word for the write-up. For times it is what the slowest one in twenty wait.
  if (q && /^(ms|s|min|h)$/.test(colOf(tableOf(m, v.table)!, v.y[0])?.unit ?? "")) {
    const plain = q.title.replace(/\bthe (p95|95th percentile)\b/gi, (w) =>
      /^T/.test(w) ? "The slowest one in twenty" : "the slowest one in twenty",
    );
    if (wordCount(plain) <= PLOT_LIMITS.titleWords) q.title = plain;
  }
  return q;
}
/** A write-up whose one table is the only data there is has stated every number in it. */
const onlyTable = (m: Settled, v: View) => {
  const t = tableOf(m, v.table)!;
  return !!v.small && t.from.kind === "doc-table" && m.tables.filter((q) => !q.made).length === 1;
};
/**
 * The engine's own graph: its best view that gives back a number the write-up states where it says
 * what it found. Nothing less is drawn without being asked for. With the model's answer to hand, the
 * words that are still true of what is drawn are kept.
 */
/** "Got weaker as more was replaced", where every line falls all along as its scale rises. */
const goes = (m: Settled, v: View, s: string): boolean => {
  const p = s.split(/\s+(?:as|when|with)\s+/),
    unit = colOf(tableOf(m, v.table)!, v.y[0])?.unit,
    a = p.length === 2 ? moves(p[0]!, unit) : [],
    b = p.length === 2 ? moves(p[1]!) : [];
  return a.length === 1 && b.length === 1 && b[0]!.way === 1 && !causes(s) && a[0]!.way === steady(m, v, v.mark);
};
/** The title an answer gave its own picture, where it is just as true of code's: the answer's numbers are averages of what is drawn, it types no number itself, and no check turns it down. */
type Title = { title: string; values: readonly string[] };
const named = (m: Settled, v: View, titles: readonly Title[]): string | undefined => {
  const t = tableOf(m, v.table)!,
    drawn = new Set(visible(m, v).map((f) => f.text.replace(/[^\d.]/g, "")));
  // A number the title types is tied to the one the picture prints, and the title stands where nothing turns it down.
  const foot = [v.x, v.by, ...v.only.map((o) => o.col)],
    pool = m.facts.filter((f) => f.table === v.table && f.cols[0] === v.y[0] && f.conds.every((c) => c.op === "=" && foot.includes(c.col))),
    printed = new Set([...drawn, ...pool.map((f) => f.text.replace(/[^\d.]/g, ""))]);
  const typed = titles.flatMap(({ title: s, values }) => {
    if (!/\d/.test(s) || values.length < 2 || !values.every((q) => printed.has(q.replace(/[^\d.]/g, ""))) || UNSAID.test(s)) return [];
    const x = colOf(t, v.x),
      tied = wordCount(s) <= PLOT_LIMITS.titleMost ? tiedTitle(s, pool, x ? { name: x.name, unit: x.unit } : null, m.text) : null;
    return tied && !claim(m, tied.rest, { v, f: tied.f }, [tied.f], []) ? [tied.title] : [];
  })[0];
  if (typed) return typed;
  return titles.find(
    ({ title: s, values }) =>
      s &&
      v.mark &&
      values.length > 1 &&
      values.every((q) => drawn.has(q.replace(/[^\d.]/g, ""))) &&
      !/[\d{}]/.test(s) &&
      wordCount(s) <= PLOT_LIMITS.titleMost &&
      moves(s, colOf(t, v.y[0])?.unit).length > 0 &&
      !UNSAID.test(s) &&
      (goes(m, v, s) || !claim(m, s, { v, f: v.mark }, [], [])),
  )?.title;
};
/** The write-up's own sentence, unless it gives a number the picture hasn't got: "from 19 before" over the afters alone. It is then only offered, as a start. */
const seenIn = (s?: string): string | undefined =>
  s && !/\{S\d+\}/.test(s) && !/\d/.test(s.replace(/\{F\d+\}/g, "").replace(/\b(?:1[5-9]|20)\d\d\b/g, "")) ? s : undefined;
export function byCode(m: Settled, misses: Miss[] = [], pick?: Pick, titles: readonly Title[] = []): Outcome {
  const gives = (v: View) =>
    (v.form === "nothing" && !!v.mark?.unclear) ||
    (tableOf(m, v.table)!.made && v.form === "dated") ||
    onlyTable(m, v) ||
    visible(m, v).some((f) => f.meets.some((h) => h.q >= 0.3 && h.s.figs + (h.s.of ? 2 : 0) > 0 && found(m, h.s) && creditOf(f) > 0.25));
  let v = m.views.slice(0, 6).find((q) => q.mark && gives(q));
  const q: string[] = [];
  if (!v) return bySimple(m, misses, pick);
  const seen = tableOf(m, v.table)!;
  if (seen.confirm && seen.from.kind === "picture") q.push("These numbers were read off the picture of your graph. Do they match it?");
  else if (seen.confirm) q.push("These points were read back from the picture in your PDF. Do they match your graph?");
  if (pick) {
    const f = m.facts.find((x) => x.id === pick.mark.toUpperCase()),
      mark = f && visible(m, v).includes(f) ? f : v.mark,
      t = tableOf(m, v.table)!,
      cols = [pick.x, ...pick.y, pick.by].filter((n) => n && !/^none$/i.test(n)).map((n) => findCol(t, n)?.name ?? null);
    // A note about something that isn't in the picture has nothing to stand beside.
    const other = !!pick.y.length && !!v.y.length && !pick.y.some((n) => findCol(t, n));
    return finish(m, other ? { ...pick, note: "" } : pick, v, mark, undefined, [], misses, cols, "code", q);
  }
  const theirs = named(m, v, titles),
    /* The number in the student's title is the one that is picked out. */ tied = theirs && /\{(F\d+)\}/.exec(theirs)?.[1];
  if (tied) v = { ...v, mark: m.facts.find((f) => f.id === tied) ?? v.mark };
  const says =
    theirs ?? seenIn(own(m, v, v.mark)?.title) ?? finding(m, v, v.mark, compose(m, v, { origin: "code", ids: m.ids }).recipe.centre)?.title;
  return withOwn(
    m,
    v,
    v.mark,
    done(m, compose(m, v, { origin: "code", ids: m.ids, ...(says ? { words: { title: says, names: {} } } : {}) }), misses, [
      ...(says ? [] : [TITLE_ASK]),
      ...q,
    ]),
  );
}
export function bySimple(m: Settled, misses: Miss[] = [], pick?: Pick): Outcome {
  const all = few(m),
    g =
      all &&
      all.recipe.y.some((id) => {
        const s = m.sid(id);
        return !!s && found(m, s);
      })
        ? all
        : null,
    questions: string[] = [];
  if (!g) return nothingYet(m, misses);
  if (!m.tables.some((t) => t.from.kind !== "doc-table" && !t.made))
    questions.push("Do you have the file behind this, such as a spreadsheet or a CSV?");
  const col = m.sid(g.recipe.y[0]!)?.cell,
    other = col && [...new Set(m.said.filter((s) => s.cell?.[0] === col[0]).map((s) => s.name!.split(", ").slice(1).join(", ")))].filter(Boolean);
  if (other && other.length > 1)
    questions.unshift(
      `Which one is your result: ${other
        .slice(0, 5)
        .map((q) => plainName(q))
        .join(", ")}?`,
    );
  questions.push("How many did you measure or ask?");
  // The two numbers are sure. What they count may not be, so the person says.
  if (g.recipe.y.some((id) => !m.sid(id)?.name))
    questions.unshift(
      `${g.recipe.y
        .map((id) => {
          const s = m.sid(id)!;
          return withUnit(s.of ? `${s.text} of ${s.of}` : s.text, s.of || (s.unit && s.text.includes(s.unit)) ? undefined : s.unit);
        })
        .join(" and ")}: what do these measure?`,
    );
  const w = pick
    ? words(
        m,
        pick,
        null,
        g.recipe.y.map((id) => m.sid(id)!),
        misses,
      )
    : undefined;
  if (w?.title) {
    g.recipe.title = w.title;
    g.recipe.origin = "ai-repaired";
    if (w.note) g.recipe.note = w.note;
  } else questions.unshift(TITLE_ASK);
  return done(m, g, misses, questions.slice(0, PLOT_LIMITS.questions));
}
/** Nothing the write-up says it found can be seen in the files, so nothing is drawn. One question, and up to three small graphs of what is there. */
function nothingYet(m: Settled, misses: Miss[]): Outcome {
  const options = smallOnes(m, false);
  return {
    graph: null,
    origin: "none",
    misses,
    questions: [options.length ? "Which of these shows your result?" : "What did you find, in one sentence with its number?"],
    ...(options.length ? { options } : {}),
  };
}
/** Up to three small graphs of what the files hold. The write-up's own tables are in it for a reader already, so they count only where a person has handed one over for a graph (`written`). */
export function smallOnes(m: Settled, written: boolean): Graph[] {
  const seen = new Set<string>(),
    options: Graph[] = [];
  for (const v of m.views) {
    const t = tableOf(m, v.table)!,
      k = `${v.y[0]}|${v.by ?? v.x ?? ""}`;
    if (options.length > 2 || !v.mark || (!written && t.from.kind === "doc-table" && !t.made) || seen.has(k)) continue;
    seen.add(k);
    const g = compose(m, v, { origin: "code", ids: m.ids });
    if (g.recipe.form !== "nothing" && looseGap(m, g.recipe.title, v.mark)) g.recipe.unclear = true;
    readable(g.recipe, t);
    g.recipe = RecipeSchema.parse(g.recipe);
    options.push(g);
  }
  return options;
}
/** Whether a graph the engine chose for itself has the number that was asked for on it. "The 4 mm sink ran coolest, at 60.6" says nothing over a picture of the 2 mm one. */
const prints = (m: Settled, g: Graph, s: Said) =>
  (g.recipe.form === "few" ? g.recipe.y : [g.recipe.mark]).some((id) => !!id && m.sid(id) === s) ||
  m.facts.some((f) => f.table === g.recipe.table && g.recipe.facts.some((q) => q.id === f.id) && f.meets.some((h) => h.s === s));
function simpleFrom(m: Settled, v: View): Graph | null {
  const s = visible(m, v)
    .flatMap((f) => f.meets.map((h) => h.s))
    .filter((q, i, a) => a.indexOf(q) === i && q.unit === a[0]!.unit);
  return s.length > 1 ? few(m, s.slice(0, 6)) : null;
}
/** The words print a gap, or both ends of one, that the scatter could make by itself. */
function looseGap(m: Settled, words: string, mark?: F, tested = ""): boolean {
  const used = [...new Set(slotsOf(words))].map((id) => m.facts.find((f) => f.id === id)).filter((f): f is F => !!f),
    all = mark ? [...used, mark] : used;
  // Said only where the sum can be trusted, by the rows the two averages were worked out from.
  const sound = (f: F) => {
    const t = tableOf(m, f.table);
    return (
      !t ||
      believable(
        t,
        f.parts!.map((p) => rowsIn(t, { y: [p.cols[0]!], only: p.conds })),
        { y: f.cols, by: [...f.conds.map((q) => q.col), ...(f.over ? [f.over] : [])] },
        m.sentences,
        tested,
      )
    );
  };
  if (all.some((f) => f.parts && f.unclear && sound(f))) return true;
  return m.facts.some(
    (d) =>
      d.unclear &&
      d.parts &&
      d.kind === "diff" &&
      d.parts.every((p) =>
        used.some((f) => f === p || (f.table === p.table && f.kind === p.kind && f.cols[0] === p.cols[0] && f.where === p.where)),
      ) &&
      sound(d),
  );
}
function done(m: Settled, g: Graph, misses: Miss[], questions: string[], unsure = false, mark?: F): Outcome {
  g.recipe.misses = misses.map((q) => `${q.id}: ${q.what}`);
  const ids = new Set([...g.recipe.facts.map((f) => f.id), ...g.recipe.stated.map((s) => s.id)]);
  // The last look: every slot has its value, every id is there, and the whole parses.
  for (const s of slotsOf(`${g.recipe.title} ${g.recipe.note ?? ""}`))
    if (!ids.has(s)) {
      const q = m.sid(s);
      if (q) g.recipe.stated.push(statedOf(s, q));
      else throw new Error(`no value for ${s}`);
    }
  if (g.recipe.form === "few") {
    const pm = plusMinus(
      g.recipe.y.map((id) => m.sid(id)).filter((s): s is Said => !!s),
      m.sentences,
    );
    if (pm && !g.recipe.notes?.includes(pm)) g.recipe.notes = [...(g.recipe.notes ?? []), pm];
  }
  const seen = `${g.recipe.title} ${g.recipe.note ?? ""}`;
  if (g.recipe.form !== "nothing" && looseGap(m, seen, mark ?? m.facts.find((f) => f.id === g.recipe.mark), g.recipe.tested)) g.recipe.unclear = true;
  readable(
    g.recipe,
    m.tables.find((t) => t.id === g.recipe.table),
  );
  g.recipe = RecipeSchema.parse(g.recipe);
  return { graph: g, origin: g.recipe.origin, misses, questions, ...(unsure ? { unsure } : {}) };
}
export { claim, FORMS, plainNumber };
export type { Words };
/** "Highest at 40 rpm" over several speeds: the average the title is about is that speed's own, whichever of them the write-up gives first. */
function titled(m: Settled, t: Table, v: View, title: string): F | undefined {
  if (v.small || v.y.length !== 1 || !["cloud", "time", "marks"].includes(v.form)) return undefined;
  const g = colOf(t, v.x);
  if (!g?.levels || g.levels.length < 3 || g.spans || !g.lv) return undefined;
  const said = g.levels.filter((l) => new RegExp(`(?<![\\w.,-])${l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w%]|[.,]\\d)`, "i").test(title));
  if (said.length !== 1) return undefined;
  const all = visible(m, v).filter(
      (f) =>
        (f.kind === "mean" || f.kind === "median") &&
        f.cols[0] === v.y[0] &&
        f.conds.length === 1 &&
        f.conds[0]!.col === g.name &&
        f.conds[0]!.op === "=" &&
        f.conds[0]!.value === said[0],
    ),
    y = colOf(t, v.y[0]),
    kind = y ? centreSaid(t, y, [g], m.said, m.sentences) : null;
  return all.find((f) => f.kind === kind) ?? all.find((f) => f.meets.length) ?? all.find((f) => f.kind === "mean");
}
