import type { Settled } from "./card";
import { about, grouped, marksOf, moves, stems } from "./claims";
import { colOf, gapCol, tableOf, visible, type View } from "./choose";
import { creditOf, type F } from "./facts";
import { levelOf } from "./lines";
import { kindOf, waysOf } from "./ways";
import { whenIn } from "./rows";
import { keyOf } from "./small";
import type { Said } from "./text";
import type { Table } from "./table";
import { plainName, squash } from "./num";

/**
 * What the picture picks out: whatever the title is about, whichever number was sent as the mark. A thing,
 * a group or a number the title names is made strong. When it names none, nothing is.
 */
const slotsOf = (s: string) => [...s.matchAll(/\{([FS]\d+)\}/g)].map((q) => q[1]!);
const ENDS =
  /\b(?:peak\w*|highest|largest|biggest|most|top|busiest|longest|tallest|loudest|strongest|warmest|hottest|slowest|lowest|smallest|fewest|least|shortest|quietest|weakest|coldest|cheapest|dearest|fastest|quickest|best|worst|record)\b/i;
/** "Except the last one": the row that stands apart is what the words are about. */
const BUT = /\b(?:except|apart from|bar|but (?:for|one|not|the)|other than|save for|only one|one)\b/i;
const SOME =
  /^(?:only |just |the )?(?:two|three|four|five|six|seven|eight|nine|ten) (?:[a-z]+ )?[a-z]+s\b|\b(?:most|half|third|quarter|(?:one|two|three|four|five|six|seven|eight|nine|ten) (?:out )?(?:of|in)|few|hardly any|all|every|none|nobody|everyone|no one)\b/i;
const levelOfF = (f: F, col?: string) => f.conds.find((c) => c.col === col && c.op === "=")?.value;
/** Every level a fact is about: its own, or those of the two it is between. */
const levelsOf = (f: F, col?: string): string[] => (f.parts ?? [f]).map((p) => levelOfF(p, col)).filter((q): q is string => !!q);
/** The column whose names a reader sees: the thing, the group, or the groups a share runs across. */
export const thingOf = (t: Table, v: View) => t.turned?.thing ?? v.by ?? (v.form === "shares" && colOf(t, v.x)?.levels ? v.x : undefined);
/** The levels a sentence names, in the order it names them. */
export function namedIn(t: Table, col: string, s: string): string[] {
  const g = grouped(t, colOf(t, col)!.name),
    whole = (l: string) => {
      const i = s.toLowerCase().search(new RegExp(`(?<![\\w])${l.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`));
      return i;
    };
  // "Before" and "yes" are read by what they stand for. A bare "no" or "other" names nothing by itself.
  return marksOf(g, col)
    .map((q) => ({
      l: q.level,
      i: whole(q.level) >= 0 && q.level.length > 2 ? whole(q.level) : q.re && !/^(?:no|n|false|other)$/i.test(q.level) ? s.search(q.re) : -1,
    }))
    .filter((q) => q.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((q) => q.l);
}
/** Numbers typed in the words themselves, "from 8.1% to 3.3%", "12 of 50", as the write-up states them. */
function typedIn(m: Settled, s: string): Said[] {
  const out: Said[] = [],
    t = s.replace(/\{[^}]*\}/g, " ");
  for (const q of t.matchAll(/(?<![\w.,])[£$€]?(\d[\d,]*(?:\.\d+)?)(?: (?:out )?of (?:the |my |our )?(\d[\d,]*))?/g)) {
    const v = Number(q[1]!.replace(/,/g, "")),
      of = q[2] ? Number(q[2].replace(/,/g, "")) : undefined;
    const x = m.said
      .filter((k) => k.role === "value" && Math.abs(k.value) === v && (of === undefined || k.of === of))
      .sort((a, b) => b.weight - a.weight)[0];
    if (x) out.push(x);
  }
  return out;
}
export type Picked = { f?: F; /** The level drawn strong; "" for none; left out when the mark says it. */ strong?: string };
export function picksOut(m: Settled, v: View, mark: F | undefined, title: string, note = ""): Picked {
  const t = tableOf(m, v.table)!,
    here = visible(m, v),
    col = thingOf(t, v),
    thing = colOf(t, col),
    low = title.toLowerCase();
  const related = (f: F, g: F) => f === g || !!f.parts?.includes(g) || !!g.parts?.includes(f),
    kin = mark ? [mark, ...(mark.parts ?? [])] : [];
  const who = thing && (thing.levels || thing.type === "label") ? namedIn(t, thing.name, title) : [],
    after = who.length && about(grouped(t, thing!.name), thing!.name, title),
    one = who.length === 1 ? who[0]! : after || null;
  const strongOf = (f?: F): Picked => {
    if (!thing) return { f };
    // One name in the title is the one that is strong, on either side of a difference.
    if (one) return { f, strong: one };
    const l = f ? levelsOf(f, thing.name) : [];
    return {
      f,
      ...(l.length === 1
        ? {}
        : {
            strong:
              who.length > 1 && f?.parts && l.length === 2 && /\bthan\b/i.test(title)
                ? who[0]!
                : f?.parts && /\{|\d/.test(title) && l.length === 2
                  ? l[1]!
                  : "",
          }),
    };
  };

  /* Two columns as two lines: the one the title names is the strong one, and neither is when it names both or none. */
  if (v.form === "time" && !v.by && v.y.length === 2) {
    const w = v.y.map((n) => [...stems(plainName(n))]),
      its = v.y.filter((_, k) => w[k]!.some((q) => !w[1 - k]!.includes(q) && stems(title).has(q)));
    if (its.length === 1) {
      const own1 = slotsOf(title)
        .map((id) => m.facts.find((q) => q.id === id))
        .find((q) => q && here.includes(q) && q.cols[0] === its[0]);
      return {
        f:
          mark?.cols[0] === its[0]
            ? mark
            : (own1 ??
              here.filter((f) => f.cols[0] === its[0] && f.kind === "diff").sort((a, b) => creditOf(b) - creditOf(a) || b.pull - a.pull)[0] ??
              here.find((f) => f.cols[0] === its[0] && f.kind === "value")),
      };
    }
    if (!slotsOf(title).length) return { strong: "" };
  }

  /* A number in the title, by its slot or typed out. */
  const said = [...slotsOf(title).map((id) => m.facts.find((q) => q.id === id) ?? m.sid(id)), ...typedIn(m, title)].filter((q): q is F | Said => !!q),
    own: F[] = [];
  for (const q of said) {
    const fs =
      "kind" in q
        ? [q.sizeOf ?? q]
        : [
            ...kin.filter((f) => f.meets.some((h) => h.s === q)),
            ...here
              .filter((f) => f.meets.some((h) => h.s === q && (h.q >= 0.3 || f.kind === "value")))
              .sort(
                (a, b) =>
                  Number(!!one && levelsOf(b, col).includes(one)) - Number(!!one && levelsOf(a, col).includes(one)) ||
                  Number(b.kind === "value") - Number(a.kind === "value") ||
                  creditOf(b) - creditOf(a),
              ),
          ];
    // "From 8.1% to 3.3%" beside columns whose heading leaves the unit out: the same figures are the same readings.
    if (!fs.length && !("kind" in q))
      fs.push(
        ...here.filter((f) => ["value", "mean", "median"].includes(f.kind) && !colOf(t, f.cols[0])?.unit && Math.abs(f.value) === Math.abs(q.value)),
      );
    const f = fs.find((k) => kin.includes(k) || here.includes(k));
    if (f) own.push(f);
  }
  // "Rent went up most, by £90" is the rent's rise, whoever else has a 90 in the table.
  if (v.small && v.by)
    for (const q of said) {
      if ("kind" in q) continue;
      const near = here
          .filter((f) => f.kind === "value" && levelOfF(f, v.by) && f.meets.some((h) => h.s === q) && low.includes(levelOfF(f, v.by)!.toLowerCase()))
          .sort(
            (a, b) =>
              low.indexOf(levelOfF(a, v.by)!.toLowerCase()) - low.indexOf(levelOfF(b, v.by)!.toLowerCase()) || a.cols[0]!.length - b.cols[0]!.length,
          ),
        at = title.indexOf(`{${m.ids(q)}}`);
      if (near.length > 1 && at >= 0 && low.indexOf(levelOfF(near[0]!, v.by)!.toLowerCase()) < at) return { f: near[0]! };
    }
  if (own.length) {
    // On a run every stretch prints its own number, so the step between two of them stays the thing picked out. So does a line through the whole cloud beside the numbers at its two ends.
    if (
      mark &&
      !v.small &&
      ((colOf(t, mark.over)?.spans && own.every((f) => f.conds.some((c) => c.col === mark.over))) ||
        (own.length > 1 && ["slope", "link", "fit"].includes(mark.kind) && !own.some((f) => ["slope", "link", "fit"].includes(f.kind))))
    )
      return strongOf(mark);
    // Two readings of one line, or two groups, are the gap between them.
    if (mark && !v.small && own.includes(mark)) return strongOf(mark);
    const gap =
      own.length > 1 && !own.some((f) => f.parts)
        ? (here.find((f) => f.kind === "diff" && f.parts?.every((p) => own.includes(p))) ??
          (own.length === 2 && own[0]!.cols[0] === own[1]!.cols[0]
            ? here.find(
                (f) =>
                  f.kind === "diff" &&
                  f.cols[0] === own[0]!.cols[0] &&
                  f.parts?.length === 2 &&
                  f.parts.every((p) => p.kind === "value") &&
                  own.every((o) => f.parts!.some((p) => p.value === o.value)),
              )
            : undefined))
        : undefined;
    if (gap) return v.small ? { f: gap } : strongOf(gap);
    const keep = mark && own.some((f) => related(f, mark)) ? mark : own[0]!;
    return v.small ? { f: keep } : strongOf(keep);
  }

  /* A thing or a group the title names. */
  if (one && col) {
    // "The kitchen still misses the limit" is about where it ended up, and "gained most" about how far it moved.
    if (v.small === "pair" && v.y.length === 2) {
      const its = (c?: string) => here.find((f) => f.kind === "value" && f.cols[0] === c && levelOfF(f, col) === one),
        f =
          levelOf(m, v, mark)?.kind === "aim" && /\b(?:still|miss(?:es|ed)?|limit|target|threshold|goal|standard|guideline|pass mark)\b/i.test(title)
            ? its(v.y[1])
            : /\b(?:most|least)\b(?!\s+of\b)|\blost the fewest\b|\bfrom (?:a |an )?(?:loss|deficit|surplus|profit)\b/i.test(title)
              ? (its(gapCol(t, v)) ?? its(v.y[1]))
              : /\b(?:half|third|quarters?) (?:of )?(?:the |its |their |our )?[a-z ]*?\b(?:left|quit|went|gone|lost|dropped out|gave up|stopped coming)\b|\blost [a-z ]*?\b(?:half|third|quarters?)\b/i.test(
                    title,
                  )
                ? its(v.y[1])
                : mark?.parts && levelsOf(mark, col).length > 1
                  ? (its(gapCol(t, v)) ?? its(v.y[1]))
                  : undefined;
      if (f) return { f };
    }
    if (mark && levelsOf(mark, col).includes(one)) return v.small ? { f: mark } : { f: mark, strong: one };
    const mine = here.filter(
      (f) => levelsOf(f, col).includes(one) && f.kind !== "rows" && (f.parts || !f.conds.some((c) => c.col !== col && !v.small && c.op !== "=")),
    );
    // "Lost ground", "missed it", "peaked": the reading the word is about.
    const vals = mine.filter((f) => f.kind === "value" && (!v.small || v.y.includes(f.cols[0]!))),
      down = /\b(?:los[ts]|loses|losing|loss|lowest|smallest|fewest|least|dropped|dipped|slumped)\b/i.test(title) && vals.some((f) => f.value < 0),
      top = /\b(?:peak\w*|highest|most|busiest|record|best)\b/i.test(title);
    const f = down
      ? vals.sort((a, b) => a.value - b.value)[0]
      : top && vals.length
        ? vals.sort((a, b) => b.value - a.value)[0]
        : (mine
            .filter((q) => !mark || v.small || q.kind === mark.kind || q.kind === mark.parts?.[0].kind)
            .sort((a, b) => creditOf(b) - creditOf(a) || b.pull - a.pull)[0] ?? mine.sort((a, b) => creditOf(b) - creditOf(a))[0]);
    if (f) return v.small ? { f } : { f: mark?.parts && !levelsOf(mark, col).length ? mark : f, strong: one };
  }

  /* "Four of five went up": those four. */
  const n =
    v.small === "pair"
      ? here.find(
          (f) =>
            f.kind === "count" &&
            f.conds.length === 1 &&
            f.cols[0] === gapCol(t, v) &&
            moves(title, colOf(t, v.y[0])?.unit).some(
              (w) =>
                !(w.at === 0 && /^\w+ing\b/i.test(title)) &&
                (f.conds[0]!.op.startsWith(">") ? 1 : -1) * (gapCol(t, v)!.startsWith(plainName(v.y[0]!)) ? -1 : 1) === w.way,
            ) &&
            f.value < (f.of ?? 0),
        )
      : undefined;
  if (n && SOME.test(title)) return { f: n };

  /* No name and no number. What the whole picture shows still stands; one row or one group picked out doesn't. */
  if (!mark) return { strong: thing ? "" : undefined };
  const noted = slotsOf(note)
    .map((id) => m.facts.find((q) => q.id === id))
    .find((q) => q && (here.includes(q) || q === mark));
  // "Has begun to fall since 1998": the year in the title is one end of what it is about.
  if (v.small === "run" && !v.by && v.y.length === 1 && mark.kind === "diff") {
    const x = colOf(t, v.x),
      is = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && Number.isFinite(x?.num?.[i] ?? NaN)),
      on = x ? whenIn({ cells: [], names: [], whens: is.map((i) => ({ v: x.num![i]!, label: x.raw[i] ?? String(x.num![i]) })) }, x, title) : [],
      at = (f: F) => f.conds.find((c) => c.col === v.x && c.op === "=")?.value,
      me = on.length === 1 && x ? keyOf(x, is.find((i) => x.num![i] === on[0])!) : undefined;
    if (me !== undefined && !mark.parts?.some((p) => at(p) === me)) {
      const f = here.find((q) => q.kind === "value" && q.cols[0] === v.y[0] && at(q) === me);
      if (f) return { f };
    }
  }
  const unit = colOf(t, v.y[0])?.unit,
    ways = [...moves(title, unit), ...waysOf(title, kindOf(unit, v.y[0]))].length > 0,
    single = ["value", "min", "max", "past"].includes(mark.kind);
  // "Costs nearly doubled in ten years": the two ends of a single line are where it is read from.
  if (
    single &&
    v.small === "run" &&
    !v.by &&
    v.y.length === 1 &&
    !ENDS.test(title) &&
    !BUT.test(title) &&
    !onLine(m, v, mark, title) &&
    (ways || /\b(?:doubl|tripl|trebl|halv|quadrupl)\w*/i.test(title))
  ) {
    const f = here.find((q) => q.kind === "diff" && q.ends && q.cols[0] === v.y[0]);
    if (f) return { f };
  }
  if (single) {
    // "Two of five are louder than the limit", "the tower and the desk fan": the line on the graph parts them, and no single one is the finding.
    if (who.length > 1 || (SOME.test(title) && !/\b(?:one|only)\b/i.test(title))) return {};
    if (ENDS.test(title) || BUT.test(title) || onLine(m, v, mark, title)) return { f: mark };
    // The note names a number: its own mark is the reason one is picked out.
    const f = noted;
    return f ? { f: related(f, mark) ? mark : f } : { strong: thing ? "" : undefined };
  }
  // "Rises sooner in a warmer room" is about the whole cloud, so no one stop on the way is picked out.
  if (
    v.form === "cloud" &&
    !v.small &&
    !mark.parts &&
    mark.conds.length === 1 &&
    mark.conds[0]!.col === v.x &&
    mark.conds[0]!.op === "=" &&
    !ENDS.test(title)
  )
    return {};
  if (thing && v.small && v.by) {
    const l = levelsOf(mark, col);
    if (l.length) return { strong: "" };
  }
  // One group's average beside others that weren't named says nothing about the title.
  if (thing && !mark.parts && levelsOf(mark, col).length && noted && related(noted, mark)) return { f: mark };
  if (thing && !mark.parts && levelsOf(mark, col).length && !SOME.test(title))
    return { ...(v.form === "nothing" || v.form === "shares" ? { f: mark } : {}), strong: "" };
  if (thing && mark.parts && levelsOf(mark, col).length) {
    const l = levelsOf(mark, col);
    return { f: mark, strong: ways && thing.ordered && v.form !== "nothing" ? (l[1] ?? "") : "" };
  }
  return { f: mark, ...(thing && !SOME.test(title) ? { strong: "" } : {}) };
}
/** The marked row stands on the far side of a line the title speaks of. */
const onLine = (m: Settled, v: View, f: F, title: string) =>
  /\b(?:limit|target|threshold|goal|standard|guideline|pass mark|over|under|above|below|missed|misses|passed)\b/i.test(title) && !!levelOf(m, v, f);

/* ---------------- notes ---------------- */

/** "Words apart, not a clear difference": the number it leans on isn't there. */
export function leans(note: string, names: string[]): boolean {
  const s = squash(note);
  if (!s) return false;
  if (/^(?:\{|[\u2212-]?[£$€]?\d)/.test(s)) return false;
  if (
    /^(?:of|per|by|to|from|and|or|out of|for each|each|times|per cent|percent|percentage)\b/i.test(s) &&
    !/\d|\{/.test(s.slice(0, 14)) &&
    !/^(?:from|to|by) (?:the|a|an|[A-Z])/.test(s)
  )
    return true;
  if (/^(?:[a-z%£°/]+ ){0,2}(?:apart|fewer|further apart)\b/i.test(s)) return true;
  // The number stands alone over the note, so "than pupils who started highest" is half a sentence.
  if (/^than\b/i.test(s)) return true;
  // A unit with no number before it: "minutes faster", "points lower than the north".
  const first =
    /^([a-z%°]+)\s+(?:more|less|fewer|higher|lower|faster|slower|longer|shorter|sooner|later|quieter|louder|cheaper|warmer|cooler|further|above|below|over|under|off|better|worse)\b/i.exec(
      s,
    );
  if (!first) return false;
  const u = first[1]!.toLowerCase();
  return (
    /^(?:minutes?|mins?|seconds?|secs?|hours?|days?|weeks?|months?|years?|points?|percent|metres?|miles?|degrees?|pounds?|pence|grams?|litres?|decibels?|words?|marks?|ms|cm|mm|kg|km|db|m|s|g)$/.test(
      u,
    ) ||
    names.some((n) =>
      squash(n)
        .toLowerCase()
        .split(/[ ,]/)
        .some((w) => w === u && /s$/.test(w)),
    )
  );
}
/** The stretch a stated number belongs to. */
const here = (m: Settled, v: View, id: string, step: string) => {
  const s = m.sid(id);
  return s ? visible(m, v).find((f) => !f.parts && levelsOf(f, step).length > 0 && f.meets.some((h) => h.s === s && h.q >= 0.3)) : undefined;
};
/** "Than those who started highest": set against something the picture neither names nor numbers. */
export function unseen(note: string, seen: string[], hasLine: boolean, hasMean: boolean): boolean {
  const q = /\b(?:than|compared (?:with|to)|against|versus|vs\.?|unlike)\s+(.+)$/i.exec(note);
  if (!q) return false;
  const rest = q[1]!;
  if (
    /\{|\d/.test(rest) ||
    /^(?:the )?(?:rest|others?|any(?: other)?|all(?: the)? (?:others?|rest)|before|after|either|each other|every other|it|half|chance|once|the other \w+)\b/i.test(
      rest,
    )
  )
    return false;
  if (hasLine && /\b(?:limit|target|threshold|goal|standard|guideline|line|pass mark|allowed|design)\b/i.test(rest)) return false;
  if (hasMean && /\b(?:average|mean|middle|median|typical)\b/i.test(rest)) return false;
  const w = stems(rest),
    l = seen.flatMap((n) => [...stems(n)]),
    short = seen.map((n) => n.toLowerCase());
  return (
    ![...w].some((k) => l.includes(k)) &&
    !short.some((n) => n.length > 1 && new RegExp(`(?<!\\w)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "i").test(rest))
  );
}
/** A note made only of words and numbers already printed beside the marks. */
export function echoes(note: string, seen: string[], printsAll: boolean): boolean {
  const slots = /\{|\d/.test(note);
  if (slots && !printsAll) return false;
  const bare = squash(
    note.replace(/\{[^}]*\}|[£$€]?\d[\d.,]*\S*/g, " ").replace(/\b(?:at|in|for|the|a|an|on|of|is|was|with|by)\b/gi, " "),
  ).toLowerCase();
  if (!bare) return printsAll;
  const said = seen
    .map((n) =>
      squash(
        n
          .replace(/,(?!\d).*$/, "")
          .replace(/\([^)]*\)/g, " ")
          .replace(/\b(?:at|in|for|the|a|an|on|of)\b/gi, " "),
      ).toLowerCase(),
    )
    .filter(Boolean);
  return (
    said.includes(bare) ||
    said.some((n) => n.split(" ").length > 1 && bare.length > 3 && n.startsWith(bare)) ||
    bare.split(/\s+/).every((w) => said.some((n) => n.split(/[^\p{L}\d]+/u).includes(w)))
  );
}
/** The number a note opens with belongs to one mark and the picture picks out another. */
export function elsewhere(m: Settled, v: View, note: string, p: Picked, titled: string): boolean {
  const t = tableOf(m, v.table)!,
    title = slotsOf(titled),
    col = thingOf(t, v),
    ids = slotsOf(note);
  if (!ids.length) return false;
  // On a run, "then slipped to 66%" is the last stretch's own number, already printed there. An arrow at the step before would point at the wrong place.
  const step = p.f && t.cols.find((c) => c.spans && levelsOf(p.f!, c.name).length > 0)?.name;
  if (step) {
    const on = levelsOf(p.f!, step),
      at = ids.map((id) => m.facts.find((q) => q.id === id) ?? here(m, v, id, step));
    if (at.every((f) => f && levelsOf(f, step).length > 0 && !levelsOf(f, step).some((q) => on.includes(q)))) return true;
  }
  if (!col) return false;
  const mine = p.f ? levelsOf(p.f, col) : p.strong ? [p.strong] : [];
  const fs = ids
    .map((id) => m.facts.find((q) => q.id === id))
    .filter((f): f is F => !!f)
    .map((f) => f.sizeOf ?? f);
  if (!fs.length) return false;
  const all = [
    ...fs,
    ...title
      .map((id) => m.facts.find((q) => q.id === id))
      .filter((f): f is F => !!f)
      .map((f) => f.sizeOf ?? f),
  ];
  // "Cut to 40 s", and beside it "down from 90 s": the two halves of one comparison.
  if (m.facts.some((d) => d.parts?.length === 2 && d.parts.every((q) => all.includes(q)) && fs.some((f) => d.parts!.includes(f)))) return false;
  if (p.f && fs.some((f) => f === p.f || f.parts?.includes(p.f!) || p.f!.parts?.includes(f))) return false;
  const l = fs.flatMap((f) => levelsOf(f, col));
  return l.length > 0 && mine.length > 0 && !l.some((q) => mine.includes(q));
}
