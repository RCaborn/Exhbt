import { apart, behind, hunt } from "./behind";
import { melted } from "./melt";
import { stepsOf, turnOf } from "@/components/graphs/draw/order";
import { squash } from "./num";
import type { Paper } from "./paper";
import type { Behind, Cell, Copied, Split } from "./plan";
import type { Material } from "./read-all";
import { sorter } from "./reworked";
import { isSum } from "./stands";
import { meanings } from "./traced";
import { setAside } from "./headline";
import { written } from "./written";

/**
 * The whole table. The answer copies the rows its finding speaks of, two dyes of five or three features of ten, and a reader
 * shown only those can't check "most" or "best", nor see what lost. Where the rows stand in a table of the write-up, or come
 * back from the person's file by one sure way, the others of that table are read or worked out by the very same way and stand
 * beside them, light. Nothing is added that the material doesn't hold, and a row the write-up left out stays out.
 */
export type Entire = {
  p: Copied;
  b: Behind | null;
  /** The names of the rows that were added, and of the cells that were filled. */ added: string[];
  filled: string[];
};
/** The most rows a list of names may hold. */
export const MOST = 16;
const low = (s: string) => squash(s).toLowerCase(),
  cap = (s: string) => (/^[a-z][A-Z]|^p\s?[=<>]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
/** What the codes of a file stand for, from a sheet or a table that lists them: any code the levels hold, beside words. */
function told(paper: Paper, levels: string[]): Map<string, string[]> {
  const out = new Map(meanings(paper.grids, paper.text)),
    l = new Set(levels.map(low));
  for (const g of paper.grids)
    for (let c = 0; c < 3; c++) {
      const hit = g.cells.filter((r) => l.has(low(r[c] ?? "")) && /[A-Za-z]{3}/.test(r[c + 1] ?? "") && low(r[c + 1]!) !== low(r[c]!));
      if (
        hit.length < Math.max(2, l.size * 0.6) ||
        new Set(hit.map((r) => low(r[c]!))).size < hit.length ||
        new Set(hit.map((r) => low(r[c + 1]!))).size < hit.length
      )
        continue;
      for (const r of hit) out.set(low(r[c]!), [squash(r[c + 1]!), ...(out.get(low(r[c]!)) ?? [])]);
      break;
    }
  return out;
}
/** Answers that name no thing of their own: they were compared with nothing. */
const NOBODY =
  /^(?:n\/?a|none given|not (?:known|given|stated|recorded|applicable|sure)|unknown|missing|blank|no (?:answer|reply|response|data)|prefer not to say|other|others|\?+|-+|x)$/i;
/** A row for all of them, whatever it is called: 100% of everything, and "Whole site" beside its parts. */
const ALL = /^(?:the )?(?:whole|entire|full|combined|every(?:one|body|thing)|all (?:of|the|together))\b/i;
const sumOf = (name: string, cells: readonly (Cell | null)[], unit?: string): boolean =>
  isSum([name]) || ALL.test(name.trim()) || (cells.length > 1 && cells.every((c) => !!c && c.v === 100 && (unit === "%" || /%/.test(c.text))));
/** A row that lacks what the copied ones have, a number under each heading and how sure each is, can't be compared with them. */
const asFull = (cells: readonly (Cell | null)[], p: Copied): boolean =>
  cells.length === Math.max(1, p.across.length) &&
  cells.every(Boolean) &&
  /* One number of a list, read under both headings, is no pair. */ new Set(
    cells.map((c, i) => (c!.place?.row === undefined ? `${i}` : `${c!.place.file}|${c!.place.part ?? ""}|${c!.place.row}|${c!.place.col ?? i}`)),
  ).size === cells.length &&
  (!p.rows.every((r) => r.cells.every((c) => !!c?.out)) || cells.every((c) => !!c!.out));
/** "3" and "SIGN" tell a stranger nothing unless a key says what they are. */
const CODE = /^(?:[A-Z]{1,8}\d{0,3}|[a-z]{1,3}\d{1,3}|[A-Za-z]|\d{1,3}|[A-Z\d]+(?:_[A-Z\d]+)+)$/;

/* ---------------- worked out from the readings ---------------- */

/** The same search over the sheets laid out long, for numbers no table gives back as it stands. Two numbers alone need the write-up's own words, and others it prints that come back the same way. */
export function behindLong(p: Copied, m: Material): Behind | null {
  const made = melted(p, m);
  if (!made.length) return null;
  const at = { ...m, tables: made },
    home = (b: Behind): Behind => {
      const t = made.find((q) => q.id === b.table);
      return t ? { ...b, made: b.made ?? t } : b;
    },
    b = behind(p, at);
  if (b) return b.miss ? null : home(b);
  const q = hunt(p, at).all.find(
    (x) => x.hit === x.of && x.named >= 0.9 && !x.only && x.rows?.kind === "levels" && (x.across ? x.of > 3 : x.sure > 0),
  );
  if (!q) return null;
  const { table, y, stat, rows, across, scale, n, hit, of, sure } = q,
    own = home({ table, y, stat, rows: rows!, ...(across ? { across } : {}), ...(scale !== undefined ? { scale } : {}), n, hit, of, sure });
  return /* Four numbers or more, each at its own row and under its own heading. */ across || borne(own, m) ? own : null;
}
/** "Iron averaged 3.5, alum 3.0 and no mordant 2.2": two or more other averages that the write-up prints beside the names they are of, and that come back from the same readings. */
function borne(b: Behind, m: Material): boolean {
  const t = b.made,
    y = t?.cols.find((c) => c.name === b.y[0]);
  if (!t || !y?.num || (b.stat !== "mean" && b.stat !== "median")) return false;
  const S = m.sentences.map((s) => ({ words: ` ${low(s.text).replace(/[^a-z0-9.]+/g, " ")} `, n: written(s.text) })),
    taken = new Set((b.rows as { levels: string[] }).levels.map(low));
  let ok = 0;
  for (const c of t.cols) {
    if (c === y || (c.type !== "group" && c.type !== "label")) continue;
    const w = sorter(t, c, 24);
    if (!w) continue;
    w.levels.forEach((l, k) => {
      const name = low(l)
        .replace(/[^a-z0-9.]+/g, " ")
        .trim();
      if (taken.has(low(l)) || name.length < 3 || !/[a-z]{3}/.test(name)) return;
      const v: number[] = [];
      for (let i = 0; i < t.n; i++) if (w.lv[i] === k && t.keep[i] && !Number.isNaN(y.num![i]!)) v.push(y.num![i]!);
      if (v.length < 2) return;
      v.sort((p, q) => p - q);
      const a = (b.scale ?? 1) * (b.stat === "mean" ? v.reduce((p, q) => p + q, 0) / v.length : (v[(v.length - 1) >> 1]! + v[v.length >> 1]!) / 2);
      if (S.some((s) => s.words.includes(` ${name} `) && s.n.some((x) => x.dp > 0 && Math.abs(x.v - a) <= 0.5 * 10 ** -x.dp * (1 + 1e-9)))) ok++;
    });
  }
  return ok >= 2;
}
const same = (v: number, c: Cell) => Math.abs(v - c.v) <= 0.5 * 10 ** -c.dp * (1 + 1e-9) + 1e-9 * Math.abs(c.v);

/** The names the answer gave some levels, kept; the others as the file or its key says them. Null where a level can't be said to a stranger. */
function called(levels: string[], had: string[], names: string[], key: Map<string, string[]>): string[] | null {
  const own = had.map((h, i) => {
      const v = Number(/^(?:[a-z]+\s*)?(-?\d+(?:\.\d+)?)$/i.exec(h.trim())?.[1] ?? NaN),
        m = /^(-?\d[\d,]*(?:\.\d+)?)(\s*[A-Za-z%\u00b0\u00b5]\S*)$/.exec(names[i]!),
        w = m ? Number(m[1]!.replace(/,/g, "")) : NaN;
      return m && w === v ? { k: 1, u: m[2]! } : m && w * 1000 === v && /^\s*k/i.test(m[2]!) ? { k: 1000, u: m[2]! } : null;
    }),
    smalls = own.filter((o) => o?.k === 1),
    bigs = own.filter((o) => o?.k === 1000);
  const units =
    own.length > 0 &&
    own.every(Boolean) &&
    smalls.length > 0 &&
    new Set(smalls.map((o) => o!.u)).size === 1 &&
    new Set(bigs.map((o) => o!.u)).size < 2 &&
    bigs.every((o) => low(o!.u) === `k${low(smalls[0]!.u)}`)
      ? { small: smalls[0]!.u, big: bigs[0]?.u }
      : null;
  const at = (l: string) => had.findIndex((h) => low(h) === low(l)),
    bare = had.filter((h) => CODE.test(h.trim())).length,
    says = (l: string): string | null => {
      const k = at(l);
      if (k >= 0) return names[k]!;
      // A name the answer spells in units, 1 kHz for 1000, is followed by the rest: 4000 is 4 kHz, and 250 is 250 Hz.
      const n = /^(?:[a-z]+\s*)?(-?\d+(?:\.\d+)?)$/i.exec(l.trim())?.[1];
      if (n !== undefined && units) {
        const big = units.big && Math.abs(Number(n)) >= 1000 ? units.big : null;
        return big ? `${Number((Number(n) / 1000).toFixed(3))}${big}` : `${n}${units.small}`;
      }
      const meant = key.get(low(l))?.[0];
      if (meant && /[A-Za-z]{2}/.test(meant)) return cap(squash(meant.replace(/\s*\([^)]*\)\s*$/, "")));
      if (!CODE.test(l.trim())) return cap(l);
      // 250 beside "63 Hz" and "1 kHz": the number takes the unit the answer gave its own.
      if (/^-?\d+(?:\.\d+)?$/.test(l.trim())) {
        const own = had.map((h, i) => {
            const s = /^(-?\d[\d,]*(?:\.\d+)?)\s*(\D.*)?$/.exec(names[i]!),
              before = /^(\D+?)\s*(-?\d[\d,]*(?:\.\d+)?)$/.exec(names[i]!);
            return s && Number(s[1]!.replace(/,/g, "")) === Number(h)
              ? { b: "", a: names[i]!.slice(s[1]!.length) }
              : before && Number(before[2]) === Number(h)
                ? { b: names[i]!.slice(0, names[i]!.length - before[2]!.length), a: "" }
                : null;
          }),
          one = own.find(Boolean);
        return one && own.every((o) => !o || (o.a === one.a && o.b === one.b)) ? `${one.b}${l.trim()}${one.a}` : null;
      }
      // The answer calls the others by their codes too, or the file has nothing else to call them.
      return bare === had.length && had.every((h, i) => low(names[i]!) === low(h)) ? l : null;
    };
  const out = levels.map(says);
  if (out.some((n) => n === null) || new Set(out.map((n) => low(n!))).size < out.length) return null;
  return out as string[];
}
/** Every level or column of the split that was used, with those the answer took first found among them. */
function wide(b: Behind, m: Material): { all: string[]; had: string[]; split: (l: string[]) => Split } | null {
  const s = b.rows,
    t = b.made ?? m.tables.find((q) => q.id === b.table);
  if (!t || !s || b.each || b.bands || b.ofYes) return null;
  if (s.kind === "levels") {
    const c = t.cols.find((q) => q.name === s.col),
      w = c && sorter(t, c);
    return w ? { all: w.levels, had: s.levels, split: (levels) => ({ ...s, levels }) } : null;
  }
  return null;
}

/** The rest of the rows by the way the copied ones came back, and the gaps in those that were copied. */
function workedOut(p: Copied, b: Behind, paper: Paper, m: Material): Entire | null {
  if (b.miss || b.hit < b.of || !["dots", "pairs", "sides", "lines"].includes(p.kind)) return null;
  /* A step of a line that nobody copied a number for is printed as finely as the steps beside it: 6.8 between 8.4 and 5.4, and never 7. */ const fine =
      p.kind === "lines" ? Math.max(0, ...p.rows.flatMap((r) => r.cells.map((c) => c?.dp ?? 0))) : 0,
    dp = p.across.length
      ? p.across.map((_, j) => (p.rows.some((r) => r.cells[j]) ? Math.max(0, ...p.rows.map((r) => r.cells[j]?.dp ?? 0)) : fine))
      : [Math.max(0, ...p.rows.map((r) => r.cells[0]?.dp ?? 0))],
    shown = p.rows.flatMap((r) => r.cells).find((c) => !!c)!;
  const w = wide(b, m),
    key = told(paper, w?.all ?? []),
    out =
      p.kind !== "lines" && w
        ? w.all.filter(
            (l) => !w.had.some((h) => low(h) === low(l)) && !NOBODY.test(l.trim()) && !isSum([l]) && !ALL.test(l.trim()) && !setAside(l, paper),
          )
        : [],
    levels =
      w && out.length && p.rows.length + out.length <= MOST ? w.all.filter((l) => out.includes(l) || w.had.some((h) => low(h) === low(l))) : null,
    names = levels
      ? called(
          levels,
          w!.had,
          p.rows.map((r) => r.name),
          key,
        )
      : null;
  const plan: Copied = names ? { ...p, rows: names.map((name) => p.rows.find((r) => r.name === name) ?? { name, cells: dp.map(() => null) }) } : p,
    split = names ? { ...b, rows: w!.split(levels!) } : b,
    got = apart(split, plan, m);
  if (!got) return null;
  const added: string[] = [],
    filled: string[] = [],
    /* One reading alone is no average to stand beside averages of many. */ thin =
      (b.stat === "mean" || b.stat === "median") && got.cells.every((c) => !plan.rows[c.i]!.cells[c.j] || c.rows.length > 1),
    cells = new Map(got.cells.map((c) => [`${c.i}|${c.j}`, c])),
    rows = plan.rows.flatMap((r, i) => {
      const mine = p.rows.includes(r),
        l = dp.map((d, j): Cell | null => {
          const had = r.cells[j],
            c = cells.get(`${i}|${j}`);
          /* "About 2.6" in the write-up, and the file comes to 2.6: nothing about it is rough. */ if (had)
            return had.bound === "~" && c && had.dp > 0 && same(c.v, had) ? exact(had) : had;
          if (!c || !c.rows.length || (thin && !mine && c.rows.length < 2) || !Number.isFinite(c.v)) return null;
          const v = Number(c.v.toFixed(d));
          if (mine) filled.push(p.across[j]?.name ?? r.name);
          return { v, dp: d, text: unitText(v.toFixed(d), shown, p) };
        });
      if (!mine) {
        if (l.some((c) => !c)) return [];
        added.push(r.name);
      }
      return [{ ...r, cells: l }];
    });
  // A copied row the plain working gives another number for is no table to go on with.
  if (
    got.cells.some((c) => {
      const own = plan.rows[c.i]!.cells[c.j];
      return !!own && !own.bound && !same(c.v, own);
    })
  )
    return null;
  if (!added.length && !filled.length) return null;
  const by = names ? { ...split, rows: w!.split(levels!.filter((_, i) => rows.some((r) => r.name === names[i]))) } : split;
  return { p: { ...p, rows }, b: by, added, filled };
}
const exact = ({ bound, ...c }: Cell): Cell => {
  void bound;
  return { ...c, text: c.text.replace(/^\s*(?:~|\u2248|about|around|roughly|approx(?:imately|\.)?)\s*/i, "") };
};
/** Written the way the copied ones are: "£3.20" beside "£4.10", "24%" beside "31%". */
function unitText(t: string, like: Cell, p: Copied): string {
  const s = like.text.trim(),
    n = t.replace(/^-/, "\u2212"),
    front = /^[£$€]/.exec(s)?.[0],
    back = /[\d.](\s?(?:%|°C|°F))$/.exec(s)?.[1];
  return front ? n.replace(/^(\u2212?)/, `$1${front}`) : back && p.unit ? `${n}${back}` : n;
}

/* ---------------- as they stand in the write-up's own table ---------------- */

function asWritten(p: Copied, paper: Paper): Entire | null {
  if (!["dots", "pairs", "sides"].includes(p.kind) || !p.others?.length) return null;
  const more = p.others.filter(
    (o) =>
      asFull(o.cells, p) &&
      !NOBODY.test(o.name.trim()) &&
      !sumOf(o.name, o.cells, p.unit) &&
      !setAside(o.name, paper) &&
      !p.rows.some((r) => low(r.name) === low(o.name)),
  );
  if (!more.length || more.length < p.others.length * 0.6 || p.rows.length + more.length > MOST) return null;
  const at = (cells: (Cell | null)[]) => {
      const q = cells.find((c) => c?.place?.row !== undefined)?.place;
      return q?.row ?? NaN;
    },
    rows = [...p.rows, ...more.map((o) => ({ name: cap(o.name), cells: o.cells }))],
    places = rows.map((r) => at(r.cells)),
    named = new Set(more.map((o) => low(o.name)));
  const order =
      places.every((v) => !Number.isNaN(v)) && new Set(places).size === places.length
        ? rows.map((_, i) => i).sort((a, b) => places[a]! - places[b]!)
        : rows.map((_, i) => i),
    { others, ...rest } = p,
    left = others!.filter((o) => !more.includes(o));
  return {
    p: { ...rest, rows: order.map((i) => rows[i]!), ...(left.length ? { others: left } : {}), leftOut: without(p.leftOut, named) },
    b: null,
    added: more.map((o) => cap(o.name)),
    filled: [],
  };
}
/** "Rows not shown: Elm Grove, Oak Lane", less the ones that are shown now. */
const without = (l: string[], shown: Set<string>): string[] =>
  l.flatMap((s) => {
    const m = /^([^:]*:\s*)(.*)$/.exec(s);
    if (!m) return [s];
    const names = m[2]!.split(/,\s+(?:and\s+)?|\s+and\s+/).filter((n) => !shown.has(low(n.replace(/[\u201c\u201d.]/g, ""))));
    return names.length === m[2]!.split(/,\s+(?:and\s+)?|\s+and\s+/).length ? [s] : names.length ? [`${m[1]}${names.join(", ")}`] : [];
  });

/** The plan with every row of its table, or null when it has them all, or they can't be known. */
export function entire(p: Copied, b: Behind | null, paper: Paper, m: Material): Entire | null {
  const e = asWritten(p, paper) ?? (b ? workedOut(p, b, paper, m) : null);
  if (!e) return null;
  // The rows the answer took are the ones its finding is about, when it took one or two of many and picked neither out.
  const own = p.rows.map((r) => r.name);
  return { ...e, p: { ...e.p, ...(e.added.length && !p.strong.length && own.length <= 2 ? { strong: own } : {}) } };
}

/** "Signs and parking mattered most but were done badly", and three others mattered more: the sentence is true without its "most", and what is left is still a finding. Null where the word can't go. */
export function lessMost(title: string): string | null {
  const m =
    /\b(?:matter(?:ed|s)?|chang(?:ed|es)|improv(?:ed|es)|suffer(?:ed|s)|fad(?:ed|es)|help(?:ed|s)|gain(?:ed|s)|fell|falls|rose|rises|dropp?(?:ed|s)|grew|grows|wore|slowed|worsened|varied)(\s+(?:the\s+)?most)(?=\s*(?:$|[,;.]|(?:and|but|while|yet|after|when|once|in|on|at|under|with|over|by)\b))/i.exec(
      title,
    );
  // "Signs and parking were done worst", and the café came between them: they were done badly, and that is as much as the rows bear out.
  if (!m) {
    const w = /\b(?:done|delivered|performed|handled|looked after)\s+(?:the\s+)?(worst|best)(?=\s*(?:$|[,;.]|(?:and|but|while|yet|of)\b))/i.exec(
      title,
    );
    if (!w) return null;
    const from = w.index + w[0].length - w[1]!.length;
    return `${title.slice(0, from).replace(/the\s+$/i, "")}${/worst/i.test(w[1]!) ? "badly" : "well"}${title.slice(from + w[1]!.length)}`;
  }
  const at = m.index + m[0].length - m[1]!.length;
  return title.slice(0, at) + title.slice(at + m[1]!.length);
}

/* ---------------- two things that swap places ---------------- */

const TURNS =
  /\b(?:but|while|whereas|yet|only|although|though|instead|depend(?:s|ed)?|cross(?:ed|es|over)?|swap(?:ped|s)?|flip(?:ped|s)?|revers(?:ed|es)|overt(?:ook|akes?)|opposite|either way|the other way)\b|,/i;
/**
 * "Percent off won on the cheap one, money off on the dear one": the finding is that the two swap places, and two rows of two dots leave
 * the reader to work that out. The two things are two lines, and they cross. The lines are the things that compete: the two columns
 * where two things stand side by side, and the rows where the columns are two occasions. Null where nothing swaps, where a swap is a
 * hair, or where the title says nothing of one.
 */
export function crossed(p: Copied): Copied | null {
  if (!["sides", "pairs", "lines"].includes(p.kind) || p.rows.length !== 2 || p.across.length !== 2 || p.limit || !TURNS.test(p.title)) return null;
  const c = p.rows.map((r) => r.cells);
  if (c.flat().some((x) => !x || x.bound)) return null;
  const v = c.map((r) => r.map((x) => x!.v)) as [[number, number], [number, number]],
    names = p.across.map((a) => a.name),
    byRow = p.kind !== "sides" || !!stepsOf(names) || !!turnOf(names),
    gap = byRow ? [v[0][0] - v[1][0], v[0][1] - v[1][1]] : [v[0][0] - v[0][1], v[1][0] - v[1][1]],
    span = Math.max(...v.flat()) - Math.min(...v.flat());
  if (gap[0]! * gap[1]! >= 0 || Math.min(...gap.map(Math.abs)) < span * 0.1) return null;
  // Named in the title: which of the two was ahead where. A title about one row's rise crosses nothing.
  const says = (names: string[]) => names.filter((n) => told2(p.title, n)).length,
    rows = says(p.rows.map((r) => r.name)),
    across = says(p.across.map((a) => a.name));
  if (rows < 2 && across < 2) return null;
  const { note, average, others, skipped, lead, limit, ...rest } = p;
  void average;
  void others;
  void skipped;
  void lead;
  void limit;
  if (byRow) return { ...rest, kind: "lines", swap: true, ...(note ? { note } : {}) };
  return {
    ...rest,
    kind: "lines",
    swap: true,
    across: p.rows.map((r) => ({ name: r.name })),
    acrossName: cap(p.rowIs || ""),
    rows: p.across.map((a, j) => ({ name: a.name, cells: p.rows.map((r) => r.cells[j] ?? null) })),
    rowIs: "",
    rowsAre: "",
    strong: [],
    ...(note?.at ? { note: { text: note.text, on: note.at, at: note.on } } : {}),
  };
}
const NUMBER = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  bits = (s: string) =>
    low(s)
      .replace(/\b(?:a|an)\b(?=\s+(?:minute|hour|day|week|month|year|term)\b)/g, "1")
      .split(/[^a-z0-9.]+/)
      .map((w) => (NUMBER.includes(w) ? String(NUMBER.indexOf(w)) : w))
      .filter((w) => w && !/^(?:the|of|in|on|at|a|an|to|and|with|by|for|after|before)$/.test(w));
const told2 = (title: string, name: string): boolean => {
  const t = bits(title),
    n = bits(name).filter((w) => /[a-z]{3}/.test(w)),
    like = (a: string, b: string) => a === b || (Math.min(a.length, b.length) > 3 && a.slice(0, 4) === b.slice(0, 4));
  return n.length > 0 && n.some((w) => t.some((q) => like(q, w)));
};

const ER: Record<string, string> = {
  fastest: "faster",
  quickest: "quicker",
  most: "more",
  least: "less",
  furthest: "further",
  farthest: "further",
  steepest: "more steeply",
};
/** "Rereading fell fastest", of two things: it fell faster. */
export function ofTwo(p: Copied): Copied {
  if (!p.note || p.rows.length !== 2 || p.others?.length) return p;
  const text = p.note.text.replace(
    /\b(fell|rose|dropped|grew|climbed|changed|improved|gained|lost|moved|slowed|sank|faded)( (?:by )?(?:the )?)(fastest|quickest|most|least|furthest|farthest|steepest)\b(?=\s*(?:$|[,.;]|(?:in|on|at|after|by|between|over|from|when|once|and|but)\b))/gi,
    (_, v: string, _b: string, w: string) => `${v} ${ER[w.toLowerCase()]!}`,
  );
  return text === p.note.text ? p : { ...p, note: { ...p.note, text } };
}

const LONE = /^(?:one|a single|1) (?:[a-z-]+ )?(?:reading|measurement|test|trial|score|run|result|go|sample|point|answer)\b/i,
  MIDDLE = /\b(?:medians?|means?|averages?)\b/i;
/** "One reading far off, probably a lorry" hung on the median of three says the median is far off. It is told behind the press, where the reading isn't drawn. */
export function ofOne(p: Copied, b: Behind | null): Copied {
  if (!p.note || !LONE.test(p.note.text.trim()) || (!MIDDLE.test(p.measure) && b?.stat !== "median" && b?.stat !== "mean")) return p;
  const { note, ...rest } = p,
    at = [
      note.on,
      /^[A-Z][a-z]+(?: |$)/.test(note.at ?? "") &&
      !/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)/i.test(note.at!) &&
      note.on
        ? low(note.at!)
        : note.at,
    ]
      .filter(Boolean)
      .join(", ");
  return { ...rest, leftOut: [...p.leftOut, `${at ? `${at}: ` : ""}${note.text.charAt(0).toLowerCase()}${note.text.slice(1)}`] };
}
