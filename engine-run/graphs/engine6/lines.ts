import { PLOT_LIMITS } from "./recipe";
import type { Settled } from "./card";
import type { Material } from "./read-all";
import type { F } from "./facts";
import { colOf, firstOf, inReach, rowsIn, stageOf, strength, tableOf, visible, type View } from "./choose";
import { cap } from "./simple";
import { MONTH, dayText, plainName, withUnit } from "./num";
import { aimName, isAimOf, isLeast, namedAim, tame, trusted, type Said, type Sentence } from "./text";
import type { Col, Table } from "./table";

/**
 * The one level line a graph draws across itself: an aim the write-up measures against, the place
 * where the write-up cuts the run in two, or the point of no difference. Code chooses it, places it
 * and gives it a name from the write-up's own words. The model may give the first one a better name.
 */
export type Level = {
  kind: "aim" | "cut" | "zero";
  axis: "x" | "y";
  value: number;
  /** The same line in two columns (a date, a day number) has one key. */ key: string;
  /** Which side of nothing it stands on, for a limit given without one. */ side?: "both" | "below";
  text: string;
  /** How the card says where it is. */ place: string;
  name: string;
  said?: Said;
  from?: Sentence;
};

export function levelOf(m: Material, v: View, mark?: F): Level | null {
  const t = tableOf(m, v.table)!,
    x = colOf(t, v.x),
    y = colOf(t, v.y[0]),
    strips = ["marks", "nothing", "tail"].includes(v.form) && !v.x,
    rows = rowsIn(t, v);
  let low = Infinity,
    top = -Infinity;
  if (y?.num && y.type === "number")
    for (const i of rows) {
      low = Math.min(low, y.num[i]!);
      top = Math.max(top, y.num[i]!);
    }
  // Changes run both ways from nothing, so a limit on them has a size and the rows give its side.
  const changes = !!y?.num && y.type === "number" && (low < 0 || (m.pairs.get(t.id) ?? []).some((p) => p.diff === y.name) || / change$/.test(y.name));
  const aim = m.said
      .filter(
        (s) =>
          y &&
          y.type === "number" &&
          isAimOf(s, y.unit ? "" : plainName(y.name), y.unit) &&
          (s.weight > 0.8 || namedAim(s) || isLeast(s)) &&
          (!isLeast(s) || changes),
      )
      .sort((a, b) => strength(b) - strength(a))[0],
    good = aim && changes && isLeast(aim) ? goodWay(m, aim, y!) : 0,
    side =
      aim && changes && aim.value > 0 && isLeast(aim)
        ? top <= 0 || (good < 0 && low < 0)
          ? ("below" as const)
          : low < 0 && !(good > 0 && top > 0)
            ? ("both" as const)
            : undefined
        : undefined;
  if (aim && y?.num && ["marks", "cloud", "time"].includes(v.form) && (inReach(rows, y, aim.value) || (side && inReach(rows, y, -aim.value)))) {
    const n = `${!aim.unit && y?.name && !(isLeast(aim) && y.unit) ? `${plainName(y.name)} ` : ""}${!side && !v.small && /^[a-z]/i.test(aim.unit ?? "") ? aim.text : withUnit(`${side === "below" ? "\u2212" : ""}${aim.text.replace(/^[£$€]|%$/g, "")}`, aim.unit ?? (isLeast(aim) ? y.unit : undefined))}${side === "both" ? " either way" : ""}`;
    return {
      ...(side ? { side } : {}),
      kind: "aim",
      axis: strips ? "x" : "y",
      value: aim.value,
      key: `aim|${aim.value}`,
      text: n,
      place: n,
      name: `${aimName(aim)} ${n}`,
      said: aim,
      from: aim.where.find((w) => /design|target|limit|accept|goal|pass|standard/i.test(w.text)) ?? aim.where[0],
    };
  }
  const stage = v.stage ? colOf(t, v.stage) : x && x.type !== "group" ? stageOf(t, x, visible(m, v), mark) : undefined;
  if (stage?.spans && x && (v.form === "time" || v.form === "shares" || mark?.kind === "change")) {
    const c = cutOf(m, t, stage, x);
    if (c) return c;
  }
  // Each one's own difference runs both sides of nothing, and the reader has to know which side is which.
  if (strips && y?.num && y.type === "number") {
    let lo = Infinity,
      hi = -Infinity;
    for (const i of rows) {
      lo = Math.min(lo, y.num[i]!);
      hi = Math.max(hi, y.num[i]!);
    }
    const pair = (m.pairs.get(t.id) ?? []).some((p) => p.diff === y.name),
      grew = /\b(change|growth|rise|difference|diff|gain)\b/i.test(y.name.replace(/_/g, " "));
    if (lo < 0 && hi > 0 && (pair || grew))
      return {
        kind: "zero",
        axis: "x",
        value: 0,
        key: `zero|${t.id}|${y.name}`,
        text: withUnit("0", y.unit),
        place: "0",
        name: pair ? "No difference" : "No change",
      };
  }
  return null;
}

const OWN =
    /\b(?:goals?|targets?|limits?|aims?|rules?|laws?|pass|fail|max|maximum|min|minimum|safe|safety|standard|design|budget|threshold|expected|needed|allowed|legal|recommended|guidelines?|cap|ceiling|floor|bar|cut-?off|benchmark|required|advised)\b/i,
  NONE = /\b(?:no|same|zero|break|even|equal|level|nothing|unchanged|flat)\b/i;
/** Whether a name for the line comes from the words that give its number. "The clubs change places" is another sentence's news. */
export function namesLine(name: string, l: Level): boolean {
  if (l.kind === "zero") return NONE.test(name);
  if (l.kind === "aim" && OWN.test(name)) return true;
  const words = (s: string) =>
      (s.toLowerCase().match(/[a-z]{3,}/g) ?? [])
        .filter((w) => !/^(?:the|and|for|was|were|has|had|its|our|with|this|that|from|than|when|over|under|after|before|line|mark)$/.test(w))
        .map((w) => w.slice(0, 5)),
    mine = words(name),
    from = new Set([...(l.said?.where ?? []), ...(l.from ? [l.from] : [])].flatMap((s) => words(s.text)));
  return !mine.length || !from.size || mine.some((w) => from.has(w));
}
const DOWN = "lower|less|fewer|smaller|shorter|lighter|cheaper|quieter",
  UP = "higher|more|bigger|larger|longer|greater|louder|heavier";
/** What a unit is called in a sentence: seconds are a time, kilograms a weight. */
const TIME = ["time", "times"],
  SPOKEN: Record<string, readonly string[]> = {
    ms: TIME,
    s: TIME,
    min: TIME,
    h: TIME,
    kg: ["weigh"],
    g: ["weigh"],
    "\u00b0C": ["tempe"],
    "\u00a3": ["cost", "costs", "price"],
    dB: ["noise", "loudn"],
  };
/** Which way the write-up calls better on this scale: 1 when a rise is good, \u22121 when a fall is, 0 when it doesn't say. */
export function goodWay(m: Material, aim: Said, y: Col): 1 | -1 | 0 {
  for (const w of aim.where) {
    const q = trusted(aim, w)?.way;
    if (q) return turn(y, q);
  }
  const mine = plainName(y.name)
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 3 && !/^(?:change|difference|after|before|minus|week|rate|less)$/.test(w))
    .map((w) => w.slice(0, 5));
  mine.push(...(SPOKEN[y.unit ?? ""] ?? []));
  for (const s of m.sentences) {
    const q =
      new RegExp(
        `\\b(?:an? |the )?(?:(${DOWN})|(${UP}))((?: [a-z]+){0,3}?) (?:is|are|was|were|means|the) (?:the )?(better|good|best|healthier|safer|wanted|worse|bad|worst)\\b`,
        "i",
      ).exec(s.text) ??
      new RegExp(
        `\\b(?:hoped|wanted|aimed|aim|meant|supposed|tr(?:y|ied|ying))\\b[^.;,]{0,16}?\\b(?:(lower|reduce|cut|bring down|shorten)|(raise|lift|increase|lengthen|improve))((?: [a-z]+){1,4})()`,
        "i",
      ).exec(s.text);
    if (!q) continue;
    const words = q[3]!
      .toLowerCase()
      .split(/\s+/)
      .filter((x) => x.length > 3)
      .map((x) => x.slice(0, 5));
    if (words.length && !words.some((x) => mine.includes(x))) continue;
    return turn(y, ((q[1] ? -1 : 1) * (/wors|bad/i.test(q[4] ?? "") ? -1 : 1)) as 1 | -1);
  }
  return 0;
}
/** On a scale of falls, where 5 means five lower, a fall is a plus. */
const turn = (y: Col, k: 1 | -1): 1 | -1 => (/\b(?:drop|fall|reduction|loss|decrease|saving)\b/i.test(y.name) ? (-k as 1 | -1) : k);

function cutOf(m: Material, t: Table, c: Col, x: Col): Level | null {
  const at = ["date", "order", "number"].includes(x.type) ? firstOf(t, c, x) : null;
  if (!at) return null;
  let first = -1;
  for (let i = 0; i < t.n; i++) if (c.lv![i]! > 0 && x.num && (first < 0 || x.num[i]! < x.num[first]!)) first = i;
  const text = x.type === "date" ? dayText(at.v, x.grain === "time" ? "day" : (x.grain ?? "day")) : withUnit(String(at.v), x.unit);
  const plain = c
      .levels![1]!.split(",")[0]!
      .replace(/^(\w+)s (\d+) to \d+$/, "$1 $2")
      .replace(/^from /, ""),
    named = nameCut(m, says(at.v, x, plain));
  return {
    kind: "cut",
    axis: "x",
    value: at.v,
    key: `cut|${t.id}|${first}`,
    text,
    place: x.type === "date" || x.unit ? text : cap(plain),
    name: named?.name ?? cap(plain),
    from: named?.from ?? m.sentences.find((s) => says(at.v, x, plain).test(s.text)),
  };
}
/** Every way the write-up might write the place: "3 July", "3rd July", "week 11", "575 m". */
function says(v: number, x: Col, plain: string): RegExp {
  if (x.type === "date") {
    const [d, mon, y] = dayText(v, "day").split(" ") as [string, string, string];
    return x.grain === "day" || x.grain === "time" || !x.grain
      ? new RegExp(`\\b${d}(?:st|nd|rd|th)?(?: of)? ${mon}[a-z]*\\b`, "i")
      : x.grain === "year"
        ? new RegExp(`\\b${y}\\b`)
        : new RegExp(`\\b${mon}[a-z]* ${y}\\b`, "i");
  }
  if (x.unit) return new RegExp(`(?<![\\d.])${String(v).replace(".", "\\.")}\\s?${x.unit.replace(/[^\w]/g, "\\$&")}(?![a-z])`, "i");
  const w = /^([a-z]+) (\d+)$/i.exec(plain);
  return w ? new RegExp(`\\b${w[1]}s? ${w[2]}\\b`, "i") : new RegExp(`(?<![\\w.])${plain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "i");
}
const DONE =
  "launched|introduced|installed|put up|opened|raised|changed|started|began|closed|arrived|broke|landed|went up|went in|went live|came in|came into force|goes up|goes in|starts|begins|opens";
const EMPTY = new Set(
  "about around stops from between past site sites point distance metres beach week weeks day days marks mark place position line run runs along until after before with that this then there where which were have been about over under nearly every each only just also first last half zero data rows table wide long high deep apart away".split(
    " ",
  ),
);
/** What happened at the cut, in the write-up's own words: a legend, then a thing and its verb, then the thing that stands there. */
function nameCut(m: Material, at: RegExp): { name: string; from: Sentence } | null {
  const good = (s: string) => {
    const t = cap(tame(s).replace(/^(the|a|an|when|where|my|our) /i, ""));
    return !/\d/.test(t) && /[a-z]{4}/i.test(t) && t.split(" ").length <= PLOT_LIMITS.nameWords && t.length <= 28 ? t : null;
  };
  for (const s of m.sentences) {
    const k = /\b(?:dashed|dotted|upright|vertical|red|grey|black) line\s*(?:=|:|is|marks|shows|for)\s*(?:when |where )?([a-z][a-z' -]{3,40})/i.exec(
      s.text,
    );
    const n = k && good(k[1]!.trim());
    if (n) return { name: n, from: s };
  }
  const near = m.sentences.filter((s) => at.test(s.text) && s.under !== "table");
  for (const s of near)
    for (const k of s.text.matchAll(
      new RegExp(`\\b(?:the|a|an|our|my|new)\\s+(?:[a-z-]+\\s){0,3}?([a-z-]{3,})\\s+(?:was |were |is )?(${DONE})\\b`, "gi"),
    )) {
      if (EMPTY.has(k[1]!.toLowerCase())) continue;
      const n = good(`${k[1]} ${k[2]}`);
      if (n) return { name: n, from: s };
    }
  for (const s of near) {
    const i = s.text.search(at),
      k = /([a-z]{4,})(?:,| \()?\s*(?:is |was |sits |stands )?(?:at |on )?(?:about )?$/i.exec(s.text.slice(0, i));
    if (k && !EMPTY.has(k[1]!.toLowerCase()) && !new RegExp(MONTH, "i").test(k[1]!)) {
      const n = good(k[1]!);
      if (n) return { name: n, from: s };
    }
  }
  return null;
}

/** The lines the engine would draw on its own best views, for the card: G1 first. */
export function linesOf(m: Settled): Level[] {
  const out: Level[] = [];
  for (const v of m.views.slice(0, 10)) {
    const l = levelOf(m, v, v.mark);
    if (l && l.kind !== "zero" && !out.some((q) => q.key === l.key)) out.push(l);
    if (out.length > 2) break;
  }
  return out;
}
