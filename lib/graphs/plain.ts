import { plainWhole } from "./wholes";
import { alike, speaksOf } from "./alike";
import { othersOf } from "./denies";
import type { Checked } from "@/components/graphs/draw";
import { bared, unit as withUnit } from "@/components/graphs/draw/text";
import { general, leadLine, stepsNamed, tellsOne, topStep } from "@/components/graphs/draw/tells";
import { coded, footnotes } from "./foot";
import { noted, ownTitle, spotOf, testedLine, titled } from "./headline";
import { cap, inside, laid, lengthText, list, printed, type Spot } from "./laid";
import { afterNumber, shortUnit } from "./measure";
import { squash } from "./num";
import type { Looked } from "./look5";
import type { Paper } from "./paper";
import type { Copied } from "./plan";
import type { Recipe } from "./recipe";
import { fieldOf, masked } from "./said";
import { Slots } from "./slots";
import { wordsOf } from "./alike";
import { written } from "./written";
export { recounted } from "./recount";

/**
 * The copied rows as a graph of today's forms, and nothing but those rows. Each number prints the way the source
 * writes it. Every number in the words is tied to the cell, the limit or the sentence it came from, so an edit to
 * the rows changes the words too. What was left out, and how the numbers were read, is said in `notes`.
 *
 * Without the paper, a number in the words that isn't drawn can't be looked up, and is taken as made up.
 */
export function plain(
  p: Copied,
  paper?: Paper,
  look?: Looked | null,
  /** On a run with every step of the file in it, the cells that were copied: those are marked and printed, and no others. */ given?: Spot[],
): Checked {
  if (p.kind === "whole") return plainWhole(p, paper, look);
  const g = laid(p),
    { recipe, data } = g,
    others = paper ? othersOf(p, paper) : [],
    slots = new Slots(p, g, paper, given),
    head = titled(p, slots, paper, others, look?.title, look?.shown, look?.tested),
    named = [...slots.used],
    own = head.title === null,
    tried = noted(p, slots, others, paper, look?.note),
    note: typeof tried = own && !/\{F\d+\}/.test(tried.text ?? "") ? { miss: tried.miss, gap: tried.gap } : tried,
    tested = testedLine(p, slots, paper, look?.tested),
    said = [
      ...p.leftOut,
      ...gaps(p, paper?.text),
      ...(paper ? [...coded(p, paper).map((l) => l.map((c) => `${c.name}: ${inside(c.means, paper.text)}`).join("; ")), ...footnotes(p, paper)] : []),
      ...reading(p),
    ];
  const misses = [
      ...head.notes,
      ...(own && head.fault ? [`title: ${head.fault.why}`] : []),
      ...[note.miss, tested.miss].filter((m): m is string => !!m),
    ],
    /* Which rows the finding is about is known, whatever became of the title. */ strong =
      given && p.rows.length === 2 ? [...p.strong] : strongOf(p, head.title ?? ""),
    past = strong.length ? null : onlyPast(p, head.title === null ? "" : p.title);
  if (past) strong.push(...past.names);
  recipe.title = head.title ?? ownTitle(p, paper);
  if (note.text) recipe.note = note.text;
  if (note.gap) recipe.gap = note.gap;
  if (tested.text) recipe.tested = tested.text;
  const at = note.text ? spotOf(p) : null;
  if (at) recipe.noteOn = g.where(at, true);
  // On a graph of lines the first of them is the dark one: the answer's own, whoever else the title names, or else the title's. Of two lines where nothing picks one, neither is the story.
  const of = p.rows.map((r) => r.name),
    two =
      strong.length > 1
        ? strong
        : p.kind === "lines" &&
            !strong.length &&
            of.length === 2 &&
            (p.strong.length === 1 || head.title === null || leadLine(p.title, of, p.strong, p.note?.on) < 0)
          ? of
          : null,
    first = two && p.kind === "lines" ? (two[leadLine(p.title, two, p.strong, p.note?.on)] ?? two[0]!) : null;
  if (two) recipe.strongs = first ? [first, ...two.filter((n) => n !== first)] : two;
  else if (strong.length) recipe.strong = strong[0]!;
  else if (p.rows.length > 1) recipe.strong = "";
  // The one row the finding is about has its number picked out; on a line, at the point the note or the title speaks of.
  const f0 = fieldOf(p),
    row = strong.length === 1 ? p.rows.findIndex((r) => r.name === strong[0]) : p.rows.length === 1 ? 0 : at && !strong.length ? at.i : -1,
    told = (s: Spot) => !given || given.some((q) => q.i === s.i && q.j === s.j),
    mine = named.filter((s) => s.i === row),
    /* A note on the way down takes nothing from where the line ends up. */ past1 =
      p.kind === "lines" &&
      p.rows.length === 1 &&
      at &&
      !mine.some((s) => s.j === at.j) &&
      (mine.length || oneWay(p.rows[0]!.cells) || (head.title !== null && toldWhole(p, p.title, !!recipe.flip, !!past))),
    /* "Broke even in week seven", with a note about week four: the title's step is the one picked out. */ step1 =
      p.kind === "lines" && p.rows.length === 1 && !mine.length && head.title !== null ? stepNamed(p, p.title) : null,
    /* "The slowest lap": the top of the line, or its foot, and nothing at all where the words don't settle which. */ top1 =
      !given &&
      p.kind === "lines" &&
      p.rows.length === 1 &&
      !mine.length &&
      step1 === null &&
      head.title !== null &&
      !(f0 && masked(f0, p.title).ents.some((e) => e.of === "pt"))
        ? topStep(
            p.title,
            `${p.measure} ${p.unit ?? ""}`,
            p.rows[0]!.cells.map((c) => c?.v ?? null),
          )
        : null,
    lead =
      row < 0 || p.kind === "shares" || p.kind === "dates"
        ? null
        : step1 !== null && step1 !== at?.j && told({ i: 0, j: step1 })
          ? { i: 0, j: step1 }
          : top1 !== null && top1 >= 0
            ? { i: 0, j: top1 }
            : top1 !== null && !at
              ? null
              : past1
                ? (mine.at(-1) ?? given?.findLast((s) => s.i === 0) ?? { i: 0, j: p.rows[0]!.cells.findLastIndex(Boolean) })
                : at && at.i === row && told(at)
                  ? at
                  : (slots.used.findLast((s) => s.i === row && told(s)) ??
                    given?.findLast((s) => s.i === row) ?? { i: row, j: past ? past.j : p.rows[row]!.cells.findLastIndex(Boolean) });
  if (lead && p.rows[lead.i]!.cells[lead.j]) recipe.mark = slots.fact(lead);
  // Nobody is picked out, and the table gives the average of these very rows: that is the size of the finding.
  if (!strong.length && p.average && (recipe.small === "pair" || recipe.small === "sides")) {
    const [, b] = p.average.map((c, j) => slots.mean(j, { v: c!.v, text: lengthText(p, printed(c!, afterNumber(p))) }));
    recipe.mark = b!;
  }
  if (given) recipe.steps = given.map((s) => slots.fact(s));
  const line = limitLine(p, `${recipe.title} ${recipe.note ?? ""}`, slots);
  if (line.guide) recipe.guide = line.guide;
  if (line.said) said.push(line.said);
  // "48.8 ± 1.0" is seldom one reading. Where the table calls them averages the page can say so, and otherwise it doesn't call them readings.
  const each = p.middle ?? (p.rows.some((r) => r.cells.some((c) => c?.typed)) ? "unsure" : undefined);
  if (each) recipe.each = each;
  if (said.length) recipe.notes = [...new Set(said)];
  recipe.facts = slots.facts;
  recipe.stated = slots.stated;
  recipe.misses = misses;
  if (misses.length) recipe.origin = own ? "code" : "ai-repaired";
  return { recipe, data };
}

/* ---------------- what is picked out ---------------- */

/** One or two rows: the model's, and always those the title names. Nobody when it is about them all. */
function strongOf(p: Copied, title: string): string[] {
  const n = p.rows.length;
  if (n < 2 || p.strong.length >= n) return [];
  const said = namedIn(p, title.replace(/\{[FS]\d+\}/g, " "));
  if (said.length >= n) return [];
  if (!said.length || said.length > 2 || said.every((x) => p.strong.includes(x))) return p.strong.slice(0, 2);
  const all = [...new Set([...p.strong, ...said])];
  return all.length > 2 ? said : all;
}
/** The rows a title names in the graph's own words: "the footbridge", never "side streets" for Church Street or "brightness" for bright light. */
function namedIn(p: Copied, text: string): string[] {
  const f = fieldOf(p);
  if (!f) return [];
  const plain1 = (s: string) =>
      wordsOf(s)
        .filter((w) => !w.small)
        .map((w) => (w.n !== undefined ? String(w.n) : w.w.replace(/(?<=[a-z]{3})(?:'?s)$/, ""))),
    out = new Set<number>();
  for (const e of masked(f, text).ents) {
    if (e.of !== "row" || e.ks.length > 2) continue;
    // "Answering in six lessons" counts the lessons. It isn't the row called "6 or more answers".
    const next = /^\s+[A-Za-z]/.test(text.slice(e.end)) ? wordsOf(text.slice(e.end))[0] : undefined,
      whole = plain1(text.slice(e.at, e.end)),
      counts =
        !!next &&
        !next.small &&
        next.n === undefined &&
        /^\d/.test(whole.at(-1) ?? "") &&
        e.ks.every((k) => !wordsOf(p.rows[k]!.name).some((w) => w.w === next.w));
    const t = counts ? whole.slice(0, -1) : whole,
      before = wordsOf(text.slice(0, e.at)).at(-1),
      loose = !!before && !before.small && /[A-Za-z]\s+$/.test(text.slice(0, e.at));
    for (const k of e.ks) {
      if (general(p.rows[k]!.name) && !p.strong.includes(p.rows[k]!.name)) continue;
      const n = plain1(p.rows[k]!.name),
        both = n.filter((w) => t.includes(w));
      if (both.length > 1 || (both.length && (both.includes(n[0]!) || n.length === 1 || !loose))) out.add(k);
    }
  }
  return [...out].map((k) => p.rows[k]!.name);
}

const UP = /\b(?:highest|longest|largest|biggest|heaviest|tallest|widest|hottest|warmest|loudest)\b/i,
  DOWN = /\b(?:lowest|shortest|smallest|fewest|lightest|narrowest|coldest|coolest|quietest)\b/i,
  SLOW = /\bslowest\b/i,
  FAST = /\b(?:fastest|quickest)\b/i,
  HEDGED = /\b(?:not|[a-z]+n['\u2019]t|no|never|second|third|next|nearly|almost|one of|than)\s+(?:the\s+|a\s+)?$/i;
/** The row a title speaks of without naming it: the one that holds both its numbers, "silent pupils fell from 11 to 1", or the one that came out slowest or longest when it says so. */
export function spoken(p: Copied, title: string): string[] {
  if (p.rows.length < 2 || !["pairs", "sides", "dots", "shares"].includes(p.kind) || namedIn(p, title).length) return [];
  const n = [
      ...new Map(
        written(title)
          .filter((w) => /\d/.test(w.text))
          .map((w) => [w.v, w]),
      ).values(),
    ],
    held = p.rows.map((r) => n.filter((w) => r.cells.some((c) => c && Math.abs(Math.abs(c.v) - Math.abs(w.v)) < 1e-9)).length),
    most = Math.max(...held);
  if (most > 1 && held.filter((k) => k === most).length === 1 && held.filter((k) => k > 1).length === 1) return [p.rows[held.indexOf(most)]!.name];
  if (p.rows.length < 3 || p.kind === "pairs" || p.kind === "sides") return [];
  const sort = fieldOf(p)?.sort,
    says = (re: RegExp) => {
      const m = re.exec(title);
      return !!m && !HEDGED.test(title.slice(0, m.index));
    };
  const up = says(UP) || (says(SLOW) && sort === "time"),
    down = says(DOWN) || (says(FAST) && sort === "time");
  if (up === down) return [];
  const v = p.rows.map((r) => (p.kind === "shares" ? (r.cells[0] && r.cells[1]?.v ? r.cells[0].v / r.cells[1].v : null) : (r.cells[0]?.v ?? null)));
  if (v.some((x) => x === null)) return [];
  const s = [...(v as number[])].sort((a, b) => (up ? b - a : a - b));
  return s[0] === s[1] ? [] : [p.rows[v.indexOf(s[0]!)]!.name];
}
/** A line that goes one way from its first point to its last. */
const oneWay = (cells: Copied["rows"][number]["cells"]): boolean => {
  const v = cells.flatMap((c) => (c ? [c.v] : [])),
    way = Math.sign(v.at(-1)! - v[0]!);
  return v.length > 2 && way !== 0 && v.every((x, i) => !i || way * (x - v[i - 1]!) >= 0);
};
/** The one step on the way along a line that a title names in words: "in week seven", "in March". */
function stepNamed(p: Copied, title: string): number | null {
  const f = fieldOf(p),
    l = f
      ? [
          ...new Set(
            masked(f, title)
              .ents.filter((e) => e.of === "pt" && e.ks.length === 1)
              .map((e) => e.ks[0]!),
          ),
        ].filter((j) => p.rows[0]!.cells[j])
      : [];
  if (l.length === 1 && l[0]! > 0) return l[0]!;
  const own = stepsNamed(
    title,
    p.across.map((x) => x.name),
    p.acrossName ?? "",
  ).filter((j) => p.rows[0]!.cells[j]);
  return own.length === 1 && l.every((j) => j === own[0]) ? own[0]! : null;
}
/** "Lichen thins out with distance": the title tells how the line went from its start to its end, and the line did, whatever happened to it on the way. A title that names a step on the way is about that step. */
function toldWhole(p: Copied, title: string, flip: boolean, past: boolean): boolean {
  const v = p.rows[0]!.cells.flatMap((c) => (c ? [c.v] : [])),
    t = tellsOne(title, p.measure, v, {
      steps: p.across.map((x) => x.name),
      names: [p.acrossName ?? "", p.rows[0]!.name],
      limit: p.limit?.name,
      past,
    }),
    way = Math.sign(v.at(-1)! - v[0]!) * (flip ? -1 : 1),
    f = fieldOf(p),
    end = p.across.length - 1;
  return (
    t.run &&
    !t.turn &&
    !t.point &&
    way !== 0 &&
    (!t.way || t.way === way) &&
    !(f && masked(f, title).ents.some((e) => e.of === "pt" && e.ks.some((k) => k > 0 && k < end)))
  );
}
/** "Only one of twelve reads as plain English", and one row is over the line drawn at 60: that is the row it speaks of. */
function onlyPast(p: Copied, title: string): { names: string[]; j: number } | null {
  const l = p.limit,
    m = /\b(?:only|just)\s+(one|two|1|2)\b/i.exec(title),
    n = m ? (/one|1/i.test(m[1]!) ? 1 : 2) : 0;
  if (!n || !l || l.on !== "values" || !["pairs", "sides", "dots"].includes(p.kind) || p.rows.length < n + 2) return null;
  for (const j of p.rows[0]!.cells.map((_, k) => k)) {
    const over = p.rows.filter((r) => r.cells[j] && r.cells[j]!.v >= l.v),
      under = p.rows.filter((r) => r.cells[j] && r.cells[j]!.v < l.v);
    for (const x of [over, under]) if (x.length === n && over.length + under.length === p.rows.length) return { names: x.map((r) => r.name), j };
  }
  return null;
}

/* ---------------- the limit's line ---------------- */

const CHANGE = /\b(?:chang\w*|differen\w*|gain\w*|loss\w*|los[et]\w*|rise|fall|drop|increase|decrease|shift)\b/i;
/** "A change worth acting on, 5\u00b0" is how far two readings may lie apart. On a scale of the readings themselves its line would stand at 5\u00b0 and mean nothing. */
const APART = /\b(?:changes?|changed|differences?|differ|disagree\w*|gaps?|apart|errors?|misses|out by)\b/i;
/** A line at the limit when it stands near the numbers, or a word about it when it doesn't. */
function limitLine(p: Copied, words: string, slots: Slots): { guide?: Recipe["guide"]; said?: string } {
  const l = p.limit;
  if (!l || p.kind === "dates") return {};
  const x = l.on === "across",
    cells = p.rows.flatMap((r) => r.cells),
    shares = p.rows.flatMap(({ cells: [a, b] }) => (a && b?.v ? [(100 * a.v) / b.v] : [])),
    of = (list: typeof cells) => list.flatMap((c) => (c ? [c.v] : []));
  const V =
    p.kind === "shares"
      ? shares
      : x && p.kind === "lines"
        ? p.across.map((a, j) => a.at ?? j)
        : of(p.kind === "cloud" ? cells.filter((_, k) => k % 2 === (x ? 0 : 1)) : cells);
  if (!V.length || (x && p.kind !== "lines" && p.kind !== "cloud")) return {};
  // One row's own number under its own name is on the graph already.
  if (
    !x &&
    p.rows.some(
      (r) =>
        r.cells.some((c) => c?.v === l.v) &&
        (alike(r.name, l.name) >= 0.8 ||
          speaksOf(
            l.name,
            r.name,
            p.rows.filter((q) => q !== r).map((q) => q.name),
          ) >= 0.9),
    )
  )
    return {};
  const lo = Math.min(...V),
    hi = Math.max(...V),
    span = hi - lo || Math.abs(hi) || 1,
    used = slots.stated.find((s) => s.value === l.v && words.includes(`{${s.id}}`)),
    below = l.v > 0 && hi <= 0 && CHANGE.test(p.measure),
    v = below ? -l.v : l.v,
    first = l.name
      .split(" ")[0]!
      .toLowerCase()
      .replace(/[^a-z]/g, ""),
    far = used || (first && new RegExp(`\\b${first}\\b`, "i").test(words)) ? 4 : 1.2;
  const apart =
    !x && (v < lo || v > hi) && APART.test(l.name) && !APART.test(`${p.measure} ${p.across.map((q) => q.name).join(" ")}`) && !CHANGE.test(p.measure);
  if (apart || v < lo - span * far || v > hi + span * far) return { said: `${cap(l.name || "The limit")}, ${limitText(p)}, isn't shown` };
  const text = squash(l.text);
  return {
    guide: {
      kind: "level",
      at: used?.id ?? slots.say(signed(text, l.v), l.v, text),
      axis: x ? "x" : "y",
      ...(below ? { side: "below" as const } : {}),
      ...(l.name ? { name: l.about ? `${l.name}, about` : l.name } : {}),
    },
  };
}
/** "(\u00a31,000)" prints as the rows' own losses do: "\u2212\u00a31,000". */
const signed = (t: string, v: number): string => (v < 0 ? t.replace(/^\((.*)\)$/, "\u2212$1") : t);
const limitText = (p: Copied): string => {
  const t = signed(squash(p.limit!.text), p.limit!.v),
    along = p.limit!.on === "across",
    u = along ? p.acrossUnit : afterNumber(p),
    half = along ? shortUnit(u) : p.unit;
  return u && !t.includes(u) && /\d$/.test(t)
    ? withUnit(t, u)
    : /* Half a unit beside the line goes, as it does beside the marks. */ half === u
      ? t
      : bared(t, half);
};

/* ---------------- what is said underneath ---------------- */

/** A share with no part or no whole isn't drawn, and the drawing has nowhere to say so. */
function gaps(p: Copied, text?: string): string[] {
  if (p.kind !== "shares") return [];
  return [0, 1].flatMap((j) => {
    const l = p.rows.filter((r) => !r.cells[j]).map((r) => r.name);
    return l.length ? [`No ${inside(p.across[j]!.name, text)} for ${list(l)}`] : [];
  });
}
function reading(p: Copied): string[] {
  return p.rows.some((r) => r.cells.some((c) => c && c.v < 0 && /^[£$€]?\s?\(/.test(c.text)))
    ? ["Numbers in brackets are below zero", ...spreads(p)]
    : spreads(p);
}
/** "Typed with a ±, which isn't drawn: Truss 182 ± 9 and Arch 134 ± 12". */
function spreads(p: Copied): string[] {
  const l = p.rows.flatMap((r) => {
    const t = r.cells.flatMap((c) => (c?.typed ? [c.typed.replace(/\s?\+\s?\/?\s?[-\u2212\u2013]\s?/, " \u00b1 ")] : []));
    return t.length ? [`${p.rows.length > 1 || p.kind === "dots" ? `${r.name} ` : ""}${list(t)}`] : [];
  });
  if (!l.length) return [];
  return [
    `Typed with a \u00b1${p.rows.every((r) => r.cells.every((c) => !c || c.out)) ? "" : ", which isn't drawn"}: ${l.slice(0, 12).join("; ")}${l.length > 12 ? `; and ${l.length - 12} more` : ""}`,
  ];
}
