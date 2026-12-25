import {
  answers,
  beside,
  cap,
  EDGE,
  fine,
  finish,
  fitRows,
  groups,
  LEAD,
  list,
  low,
  made,
  number,
  plural,
  r1,
  say,
  set,
  squash,
  titleOf,
  under,
  word,
} from "./kit";
import { findSets, tally, type Sets } from "./sets-read";
import type { Fault, Form, Graph, Mark, Offer, Scene, Shade, Told, Vouched } from "./types";

/**
 * Things that can be in several sets at once, one dot for each, counted into the one combination it is in: in all three, in two, or in one alone. On a laptop each row
 * says its combination by circles under the sets' names, joined where it is in more than one. On a phone the row says it in words. Every row's dots stand the same
 * number deep, so that how far they reach is how many there are.
 *
 * On the recipe: `set.sets` are the names, whose columns are `s1`, `s2` and so on with a 1 or a 0; `e1` and so on are what each did, for a press. `set.all` is how many
 * rows the file has, those in no set among them, and `set.each` what a set is ("stresses").
 */
type Combo = { key: string; on: number[]; rows: number[]; name: string };
const names = (g: Graph) => set(g, "sets", [] as string[]),
  thing = (g: Graph) => g.name("row"),
  things = (g: Graph) => g.name("rows"),
  each = (g: Graph) => set(g, "each", "sets"),
  WORDS = ["none", "one", "two", "three", "four", "five"];
function combosOf(g: Graph): Combo[] {
  const N = bared(names(g)),
    S = N.map((_, k) => g.val(`s${k + 1}`)),
    by = new Map<string, number[]>();
  for (let i = 0; i < g.n; i++) {
    const key = S.map((s) => (s[i] === null || s[i] === undefined ? 0 : s[i]! > 0 ? 1 : 0)).join("");
    if (!key.includes("1")) continue;
    (by.get(key) ?? by.set(key, []).get(key)!).push(i);
  }
  return [...by]
    .map(([key, rows]) => {
      const on = [...key].flatMap((c, k) => (c === "1" ? [k] : []));
      return {
        key,
        on,
        rows,
        name:
          on.length === N.length
            ? `All ${WORDS[N.length] ?? N.length}`
            : on.length === 1
              ? `${N[on[0]!]} only`
              : cap(list(on.map((k, i) => (i ? low(N[k]!) : N[k]!)))),
      };
    })
    .sort((a, b) => b.on.length - a.on.length || b.rows.length - a.rows.length);
}
const total = (C: Combo[]) => C.reduce((a, c) => a + c.rows.length, 0);
const ALL = /\b(?:all (?:of (?:them|the)|three|four|five|\d)|every (?:one|single)?|each of the (?:three|four|five)|common to|core)\b/i,
  ONE = /\b(?:only one|just one|one (?:alone|only)|a single|exactly one|specific to (?:one|a)|unique to (?:one|a)|not shared)\b/i,
  MULTI = /\b(?:more than one|at least two|two or more|several)\b/i;
/** "Photo app, chat app and video app" is photo, chat and video: a last word they all have is said by the picture. */
function bared(N: string[]): string[] {
  const last = N.map((n) => (/\s(\S+)$/.exec(n)?.[1] ?? "").toLowerCase());
  return last[0] && last.every((w) => w === last[0]) ? N.map((n) => n.replace(/\s\S+$/, "")) : N;
}
/** The combinations a title is about: all of them at once, one alone, more than one, or those that hold the sets it names. */
function darkOf(g: Graph, C = combosOf(g)): string[] {
  const t = titleOf(g),
    N = names(g),
    n = N.length,
    keys = (f: (c: Combo) => boolean) => C.filter(f).map((c) => c.key);
  if (ONE.test(t)) return keys((c) => c.on.length === 1);
  if (MULTI.test(t)) return keys((c) => c.on.length > 1);
  if (ALL.test(t)) return keys((c) => c.on.length === n);
  const said = N.flatMap((q, k) => (new RegExp(`(?<![\\w])${q.toLowerCase().replace(/[^\w ]/g, ".")}`, "i").test(t) ? [k] : []));
  if (!said.length || said.length === n) return keys((c) => c.on.length === n);
  if (said.length === 1 && /\b(?:only|alone|unique|specific|nothing else)\b/i.test(t)) return keys((c) => c.on.length === 1 && c.on[0] === said[0]);
  if (/\bonly\b/i.test(t) && !/^only\b/i.test(t)) return keys((c) => c.on.length === said.length && said.every((k) => c.on.includes(k)));
  return keys((c) => said.every((k) => c.on.includes(k)));
}
function build(t: Parameters<Form["offers"]>[0], f: Sets, told: Told, text: string) {
  const S = f.rows.map((i) => ({ i, s: f.inside(i) })),
    any = S.filter((q) => q.s.some((v) => v === 1)),
    gaps = S.filter((q) => q.s.some((v) => v === null)).length,
    row = f.thing;
  return finish(
    sets,
    {
      t,
      data: {
        rows: any.length,
        cols: [
          ...(f.row
            ? [
                groups(
                  "name",
                  any.map(({ i }) => squash(f.row!.raw[i] ?? "")),
                ),
              ]
            : []),
          ...f.names.map((_, k) =>
            made(
              `s${k + 1}`,
              any.map((q) => q.s[k] ?? null),
            ),
          ),
          ...(f.show ?? []).slice(0, 4).map((c, k) =>
            made(
              `e${k + 1}`,
              any.map(({ i }) => (Number.isFinite(c.num![i]!) ? c.num![i]! : null)),
              Math.min(2, c.dp),
              c.unit,
            ),
          ),
        ],
      },
      names: {
        row,
        rows: plural(row, 2),
        ...(f.row ? { name: cap(row) } : {}),
        ...Object.fromEntries(f.names.map((n, k) => [`s${k + 1}`, n])),
        ...Object.fromEntries(
          (f.show ?? [])
            .slice(0, 4)
            .map((c, k) => [`e${k + 1}`, `${f.names[k]}, ${/log/i.test(c.name) ? "change on a scale of doublings" : "change"}`]),
        ),
      },
      y: ["s1"],
      set: { sets: f.names, all: f.rows.length, each: f.each },
      notes: gaps
        ? [`${number(gaps, 0)} ${plural(row, gaps)} had no result for one of the ${f.each}, and ${gaps === 1 ? "is" : "are"} counted as not in it.`]
        : [],
    },
    { ...told, strong: [] },
    text,
  );
}

/* ---------------- drawing ---------------- */

const MOST = 10,
  /** By name, on a phone, where every one is a line of words. */ NAMED = 6;
/** The rows there is room for: the title's own, then the largest, in their order. */
function shownOf(C: Combo[], D: string[], most = MOST): [Combo[], Combo[]] {
  // "And one more" takes the room the one would.
  if (C.length <= most + 1) return [C, []];
  const keep = new Set([...C].sort((a, b) => Number(D.includes(b.key)) - Number(D.includes(a.key)) || b.rows.length - a.rows.length).slice(0, most));
  return [C.filter((c) => keep.has(c)), C.filter((c) => !keep.has(c))];
}
/** On a tile there are no names, so the circles stand small on the left and the dots are as large as let the longest row reach the right and the last one the foot. */
function onTile(s: Scene, g: Graph): void {
  const all = combosOf(g),
    D = darkOf(g, all),
    [C] = shownOf(all, D),
    N = names(g).length,
    H = s.tall ?? s.w * 0.75;
  s.h = Math.ceil(H);
  if (!C.length) return;
  const step = Math.min(15, H / C.length / 1.6),
    x0 = 6 + N * step + 6,
    gap = Math.min(12, (H * 0.32) / C.length),
    most = Math.max(...C.map((c) => c.rows.length)),
    by = Math.max(1, Math.ceil(C.reduce((a, c) => a + c.rows.length, 0) / 1400)),
    tall = (H - 6 - gap * (C.length - 1)) / C.length;
  let deep = 1,
    pitch = 0;
  for (let d = 1; d < 30; d++) {
    const p = Math.min(9, tall / d, (s.w - 4 - x0) / Math.ceil(most / by / d));
    if (p > pitch) [deep, pitch] = [d, p];
  }
  const field = deep * pitch,
    apart = (H - 6 - field * C.length) / Math.max(1, C.length - 1),
    marks: Mark[] = [];
  C.forEach((c, k) => {
    const sh: Exclude<Shade, "ink"> = D.includes(c.key) ? "strong" : "soft",
      layer = sh === "strong" ? ("finding" as const) : ("marks" as const),
      y = 3 + k * (field + (C.length > 1 ? apart : 0)),
      cy = y + field / 2,
      x = (j: number) => 6 + (j + 0.5) * step,
      rad = Math.max(1, Math.min(3, pitch * 0.36));
    if (c.on.length > 1) fine(s, layer, sh, `M${r1(x(c.on[0]!))} ${r1(cy)}H${r1(x(c.on.at(-1)!))}`, 1.4);
    s.marks(
      layer,
      sh,
      c.on.map((j) => [x(j), cy] as [number, number]),
      Math.min(4.2, step * 0.3),
      { halo: true },
    );
    const at = Array.from(
      { length: Math.ceil(c.rows.length / by) },
      (_, i) => [x0 + (Math.floor(i / deep) + 0.5) * pitch, y + ((i % deep) + 0.5) * pitch] as [number, number],
    );
    s.marks(layer, sh, at, rad, {});
    at.forEach(([px, py], i) => marks.push({ x: px, y: py, k: c.rows[i * by]!, shade: sh }));
  });
  answers(
    s,
    sets,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

function draw(s: Scene, g: Graph): void {
  const N = names(g),
    heads = N.map((n) => fitRows(s, n, 104, "b", 2)),
    /* Three stand as far apart as each other. Four or more take what each name needs. */ need = heads.map((h) =>
      Math.max(58, Math.ceil(Math.max(...h.map((w) => s.m(w, s.tag, "b")))) + 18),
    ),
    wides = N.length > 3 ? need : need.map(() => Math.max(...need)),
    across = wides.reduce((a, b) => a + b, 0),
    /* The circles want half the page at the most: past that the rows say it in words, as a phone's do. */ small = s.phone || across > s.w * 0.46,
    all = combosOf(g),
    D = darkOf(g, all),
    [C, rest] = shownOf(all, D, small ? (names(g).length > 3 ? NAMED - 1 : NAMED) : MOST),
    T = total(all);
  if (!C.length) {
    s.h = 60;
    return;
  }
  const top1 = Math.max(...C.map((c) => c.rows.length)),
    by = Math.max(1, Math.ceil(T / 2600)),
    share = (c: Combo) => `${(100 * c.rows.length) / T < 1 ? "under 1" : number(Math.round((100 * c.rows.length) / T), 0)}%`,
    lead = D.length === 1 ? D[0] : undefined,
    tag = (c: Combo) => [
      {
        text: number(c.rows.length, 0),
        size: c.key === lead ? (s.phone ? 21 : 25) : s.tag,
        weight: c.key === lead ? ("f" as const) : D.includes(c.key) ? ("b" as const) : ("r" as const),
      },
    ],
    marks: Mark[] = [];
  const mid = (k: number) => wides.slice(0, k).reduce((a, b) => a + b, 0) + wides[k]! / 2,
    x0 = small ? 4 : across + 12,
    numW = Math.max(...C.map((c) => s.size(tag(c)).w)) + (small ? 0 : 52),
    room = small ? s.w - EDGE - x0 - 4 : s.w - EDGE - x0 - numW - 10;
  // The row the title is about has its share beside its number too, and where it is the longest that has to fit.
  const led = C.find((c) => c.key === lead),
    first = led?.rows.length ?? 1,
    own = led && !small ? s.w - EDGE - x0 - 9 - s.size(tag(led)).w - 6 - s.m(`${share(led)} of them`, s.tag, "r") - 2 : room;
  // As few deep as leaves each dot a dot: every row the same.
  let deep = 1,
    pitch = 0;
  for (deep = small ? 3 : 2; deep < 40; deep++) {
    pitch = Math.min(small ? 6 : 7, room / Math.ceil(top1 / by / deep), own / Math.ceil(first / by / deep));
    if (pitch >= (small ? 3.6 : 4.2)) break;
  }
  const rad = Math.max(1.1, Math.min(2.6, pitch * 0.36)),
    field = deep * pitch;
  let y = 0;
  if (!small) {
    const h = Math.max(...heads.map((q) => q.length)) * s.tag * LEAD;
    N.forEach((_, k) => {
      const own = all.filter((c) => c.on.includes(k)).reduce((a, c) => a + c.rows.length, 0),
        cx = mid(k);
      s.write(
        "groups",
        heads[k]!.map((text) => ({ text, weight: "b" as const, row: true })),
        cx,
        h - heads[k]!.length * s.tag * LEAD,
        "middle",
      );
      s.write("groups", [{ text: number(own, 0), tone: "muted" as const }], cx, h, "middle");
    });
    y = h + s.tag * LEAD + 12;
  }
  let bandOf = C[0]!.on.length;
  for (const c of C) {
    const dark1 = D.includes(c.key),
      sh: Exclude<Shade, "ink"> = dark1 ? "strong" : "soft",
      layer = dark1 ? ("finding" as const) : ("marks" as const);
    if (c.on.length !== bandOf) {
      y += small ? 4 : 10;
      bandOf = c.on.length;
    }
    if (small) {
      const w = [{ text: c.name, weight: dark1 ? ("b" as const) : ("r" as const), row: true }],
        q = s.size(tag(c)),
        h = Math.max(q.h, s.size(w).h);
      s.write(dark1 ? "finding" : "groups", w, 0, y + h - s.size(w).h);
      s.write(dark1 ? "finding>groups" : "groups", tag(c), s.w - EDGE, y + h - q.h - (c.key === lead ? 0 : 0), "end");
      y += h + 5;
    }
    const cy = y + field / 2;
    if (!small) {
      const X = mid;
      if (c.on.length > 1) fine(s, dark1 ? "finding>marks" : "groups>marks", sh, `M${r1(X(c.on[0]!))} ${r1(cy)}H${r1(X(c.on.at(-1)!))}`, 2);
      s.marks(
        "guides>marks",
        "quiet",
        N.flatMap((_, k) => (c.on.includes(k) ? [] : [[X(k), cy] as [number, number]])),
        2.4,
        { sole: true, halo: true },
      );
      s.marks(
        dark1 ? "finding>marks" : "groups>marks",
        sh,
        c.on.map((k) => [X(k), cy] as [number, number]),
        5.4,
        { halo: true },
      );
    }
    const n = Math.ceil(c.rows.length / by),
      at = Array.from({ length: n }, (_, i) => [x0 + (Math.floor(i / deep) + 0.5) * pitch, y + ((i % deep) + 0.5) * pitch] as [number, number]);
    s.marks(layer, sh, at, rad, {});
    at.forEach(([px, py], i) => marks.push({ x: px, y: py, k: c.rows[i * by]!, shade: sh }));
    const end = x0 + Math.ceil(n / deep) * pitch;
    s.room.hold({ x: x0, y, w: end - x0, h: field }, "mark");
    if (!small) {
      const b = beside(s, dark1 ? "finding>groups" : "groups", tag(c), end + 9, cy);
      if (c.key === lead) beside(s, "finding", [{ text: `${share(c)} of them` }], b.x + b.w + 6, cy + 2);
    }
    y += field + (small ? 12 : Math.max(13, 24 - field));
  }
  if (rest.length) y = beside(s, "groups", [{ text: `and ${WORDS[rest.length] ?? "several"} more`, tone: "muted" }], x0, y + 9).y + s.tag * LEAD + 6;
  s.h = y;
  const none = set(g, "all", T) - T;
  if (none > 0)
    under(
      s,
      `${number(none, 0)} more ${none === 1 ? `${thing(g)} is` : `${things(g)} are`} in none of them, and ${none === 1 ? "isn" : "aren"}\u2019t drawn.`,
      // Two in ten of the people asked are part of the finding, and a reader sees them told. A few, or the thousands of a long list, wait behind the press.
      none < set(g, "all", T) * 0.1 || none > set(g, "all", T) * 0.5,
    );
  if (by > 1) under(s, `One dot is ${by} ${things(g)}.`);
  answers(
    s,
    sets,
    g,
    marks,
    marks.filter((m) => m.shade === "strong").map((m) => m.k),
  );
}

/* ---------------- words ---------------- */

const FEW = /\b(?:few|small|little|hardly any|minority|rarely|rare|handful|under half|less than half)\b/i,
  MANY = /\b(?:most|many|majority|largely|mostly|more than half|over half|nearly all|usually)\b/i,
  NOT = /\b(?:not|never|no|but)\b|n['\u2019]t\b/i;
const sum = (C: Combo[], D: string[]) => C.filter((c) => D.includes(c.key)).reduce((a, c) => a + c.rows.length, 0);
const both = (g: Graph) => `all ${WORDS[names(g).length] ?? names(g).length}${each(g) === "sets" ? "" : ` ${each(g)}`}`;
export const sets: Form = {
  id: "sets",
  offers(t, m) {
    const f = findSets(t, m);
    return f
      ? [
          {
            form: "sets",
            table: t.id,
            parts: { ...(f.row ? { name: f.row.name } : {}) },
            says: `every ${f.thing} counted by which ${f.each === "sets" ? "of them" : f.each} it is in: all, some or one`
              .split(" ")
              .slice(0, 14)
              .join(" "),
          } satisfies Offer,
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && findSets(t, m);
    return t && f ? build(t, f, told, m.wrote ?? m.text) : { miss: "nothing here is in several sets at once" };
  },
  /** How many are in each combination was copied out, and the file holds every one of them. */
  fromCopied(p, paper) {
    const cells = p.rows.flatMap((r) => r.cells.flatMap((c) => (c ? [c.v] : [])));
    if (p.kind === "cloud" || p.kind === "dates" || p.kind === "lines" || cells.length < 3) return null;
    for (const t of paper.m.tables) {
      const f = findSets(t, paper.m);
      if (!f) continue;
      const S = f.rows.map(f.inside),
        N = new Set([...tally(S).values(), ...f.names.map((_, k) => S.filter((s) => s[k] === 1).length)]);
      if (cells.filter((v) => N.has(v)).length < cells.length) continue;
      const g = build(
        t,
        f,
        { title: p.title, strong: [], ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) },
        paper.m.wrote ?? paper.m.text,
      );
      if ("g" in g && g.g.recipe.origin !== "code") return g;
    }
    return null;
  },
  facts(g) {
    const C = combosOf(g),
      N = names(g),
      T = total(C),
      D = darkOf(g, C),
      out: Vouched[] = [],
      put = (key: string, value: number, says: string, more: Partial<Vouched> = {}) => out.push({ key, value, dp: 0, says, ...more });
    if (!T) return [];
    const all = [...C].sort((a, b) => Number(D.includes(b.key)) - Number(D.includes(a.key)));
    for (const c of all) {
      put(`only:${c.name}`, c.rows.length, `${c.name} ${things(g)} shared changed`, { of: T, whole: "any" });
      put(`share:${c.name}`, (100 * c.rows.length) / T, `${c.name} share of ${things(g)}`, { unit: "%", dp: 1 });
    }
    N.forEach((n, k) =>
      put(
        `in:${n}`,
        C.filter((c) => c.on.includes(k)).reduce((a, c) => a + c.rows.length, 0),
        `${n} in all ${things(g)}`,
      ),
    );
    put("any", T, `in at least one any ${things(g)} in all`);
    put(
      "one",
      C.filter((c) => c.on.length === 1).reduce((a, c) => a + c.rows.length, 0),
      `one alone only specific ${things(g)}`,
      { of: T, whole: "any" },
    );
    put(
      "many",
      C.filter((c) => c.on.length > 1).reduce((a, c) => a + c.rows.length, 0),
      `more than one shared ${things(g)}`,
      { of: T, whole: "any" },
    );
    put("all", Math.max(T, set(g, "all", T)), `${things(g)} tested looked at in the file`);
    return out;
  },
  draw,
  tile: onTile,
  key(g) {
    const C = combosOf(g),
      D = darkOf(g, C),
      c = C.find((q) => D.includes(q.key));
    return c && D.length === 1 ? [{ shade: "strong", name: c.name, text: `${number(c.rows.length, 0)} of ${number(total(C), 0)}` }] : [];
  },
  count(g, short) {
    const T = total(combosOf(g));
    return short ? `Each dot is one ${thing(g)}.` : `${number(T, 0)} ${things(g)}, a dot each. Filled circles show which ${each(g)}.`;
  },
  speak(g) {
    const C = combosOf(g),
      T = total(C);
    return T
      ? `Of ${number(T, 0)} ${things(g)}: ${C.map((c) => `${c.name} ${number(c.rows.length, 0)}`).join(", ")}.`
      : "Nothing is left in any of them.";
  },
  table(g) {
    const C = combosOf(g),
      T = total(C) || 1,
      N = names(g);
    return {
      heads: ["Which", cap(things(g)), "Share"],
      rows: [
        ...C.map((c) => [c.name, number(c.rows.length, 0), say((100 * c.rows.length) / T, 0, "%")]),
        ...N.map((n, k) => [
          `${n}, in all`,
          number(
            C.filter((c) => c.on.includes(k)).reduce((a, c) => a + c.rows.length, 0),
            0,
          ),
          "",
        ]),
        ["In at least one", number(total(C), 0), ""],
      ],
    };
  },
  press(g, k) {
    const C = combosOf(g),
      c = C.find((q) => q.rows.includes(k)) ?? C[0]!,
      N = names(g);
    return {
      title: word(g, "name", k) || cap(thing(g)),
      rows: [
        { shade: darkOf(g, C).includes(c.key) ? ("strong" as const) : ("soft" as const), text: c.name },
        ...N.flatMap((n, j) => {
          const e = g.col(`e${j + 1}`) ? g.val(`e${j + 1}`)[k] : null;
          return e === null || e === undefined ? [] : [{ text: `${n} ${e > 0 ? "+" : ""}${number(e, g.col(`e${j + 1}`)!.dp ?? 0)}` }];
        }),
      ],
    };
  },
  own(g) {
    const C = combosOf(g),
      T = total(C),
      full = C.find((c) => c.on.length === names(g).length);
    return T ? `${number(full?.rows.length ?? 0, 0)} of ${number(T, 0)} ${things(g)} were in ${both(g)}` : "Nothing is left in any of them";
  },
  means(g, a): Fault[] {
    const C = combosOf(g),
      T = total(C),
      t = a.title ?? titleOf(g),
      D = darkOf(g, C),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    if (C.length < 2 || new Set(C.map((c) => c.rows.length)).size < 2) return [{ rule: "M7", what: "every combination holds the same number" }];
    if (g.r.origin === "code") return t === sets.own(g) ? [] : bad("the counts have changed since this title was worked out");
    if (!D.length) return [{ rule: "M5", what: "nothing is in the combination the title speaks of" }];
    const share = sum(C, D) / T;
    if (NOT.test(t)) return [];
    const few = FEW.test(t) || /^only\b/i.test(t);
    if (few && !MANY.test(t) && share > 0.5) return bad(`that is ${number(Math.round(100 * share), 0)}% of them`);
    if (MANY.test(t) && !few && share < 0.5) return bad(`that is ${number(Math.round(100 * share), 0)}% of them`);
    return [];
  },
};
