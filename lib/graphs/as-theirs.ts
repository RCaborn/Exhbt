import type { Numbers } from "./asked-numbers";
import { type Cant, isCant, meant } from "./asked-plan";
import { capital, figuresOf, first, noteAt, worded } from "./asked-draw";
import type { Checked } from "@/components/graphs/draw";
import { headingUnit, squash } from "./num";
import type { Paper } from "./paper";
import type { RawTable } from "./read";
import type { PlotData, Recipe } from "./recipe";
import { afterNumber, measured } from "./measure";
import { PLOT_LIMITS } from "./limits";
import type { Theirs } from "./rings";
import { fromNought, placesOf, readingsOf, type Reading } from "./theirs";
import { number } from "@/components/graphs/draw/text";
import { valueOf } from "./seen";

/**
 * The student's own graph redrawn in its own shape, straight from what the reader handed over. No model chooses the kind, the scales, the rows or their order.
 * From the write-up come the title, what the title is about, one note and the line on what was tested, and each of them has to stand up as it does on any graph.
 */
export type Says = {
  title?: string;
  /** What the title names, by the graph's own names: drawn dark. */
  strong?: readonly string[];
  note?: { text: string; on: string; at: string };
  tested?: string;
  /** What one line or mark is, "volunteer", where the graph doesn't say. */
  oneIs?: string;
  /** The write-up, for the numbers in the title. */
  text?: string;
};
export type Redrawn = { g: Checked; /** What the page has to say beside the graph, a sentence each. */ told: string[] };

const LINES = 12,
  /** Bars and boxes are told apart by how fine their lines are, and there are eight ways. */ WOVEN = 8,
  DOTTED = 10;
const decimals = (s: string): number => (/\.(\d+)$/.exec(s.trim())?.[1] ?? "").length;

/** The roundest numbers that say where each mark stands to within how finely it was read: 5 for 4.99, and 2015 for 2015.01. */
function rounded(all: readonly Reading[], fine: number | undefined): { v: number[]; dp: number } | null {
  if (!fine || all.some((r) => r.to !== undefined)) return null;
  const own = all.map((r) => r.at),
    many = new Set(own).size;
  for (let dp = 0; dp < 7; dp++) {
    const v = own.map((q) => Number(q.toFixed(dp)));
    if (v.every((q, i) => Math.abs(q - own[i]!) <= 3 * fine) && new Set(v).size === many) return { v, dp };
  }
  return null;
}
/**
 * How many decimals the student's own numbers had, where what we read says it surely: 46, 31 and 27 read off a graph as 45.9, 31.0 and 26.9 were whole numbers,
 * for hardly any others would all lie so near to one. Null where they could as well be anything.
 */
function plainest(v: readonly number[], fine: number | undefined): number | null {
  if (!fine) return null;
  // A blurred picture puts a mark a little further off, which then takes more readings to believe.
  for (let dp = 0; dp < 5; dp++)
    for (const off of [1.6 * fine, 3.2 * fine]) {
      const luck = Math.min(1, (2 * off) / 10 ** -dp) ** v.length;
      if (luck < 0.01 && v.every((q) => Math.abs(q - Number(q.toFixed(dp))) <= off * 1.000001)) return dp;
    }
  return null;
}
/** "Kiln" of Kiln A, Kiln B and Kiln C. */
const kindOf = (names: readonly string[]): string => {
  const all = names.map((n) => /^([A-Z]?[a-z]{2,})\s+(?:[A-Z]|\d+|[ivx]+)$/.exec(n)?.[1]);
  return names.length > 1 && all[0] && all.every((w) => w === all[0]) ? low(all[0]) : "";
};

export function asTheirs(table: RawTable, says: Says = {}, paper: Paper | null = null): Redrawn | Cant {
  const T = table.theirs,
    read = readingsOf(table),
    near = T?.along.scale === "numbers" && read ? rounded(read, table.rings?.fine.x) : null,
    all = read?.map((r, i) => (near ? { ...r, at: near.v[i]! } : { ...r }));
  if (!T || !all?.length) return { cant: "The graph doesn't say enough about how it was drawn, so it stays as your own picture." };
  /* A number written at a reading is the reading. One worked out from the drawing goes back to the whole number it was. */
  const wrote = new Map((T.printed ?? []).map((p) => [p.row, valueOf(p.text)])),
    figures =
      T.up.scale === "numbers"
        ? plainest(
            all.filter((r) => !r.five && !wrote.has(r.row)).map((r) => r.v),
            table.rings?.fine.y,
          )
        : null;
  for (const r of all) {
    const own = wrote.get(r.row);
    if (own !== undefined) r.v = own;
    else if (figures !== null && !r.five) r.v = Number(r.v.toFixed(figures));
  }
  const names = T.sets.map((s) => s.name),
    kinds = new Set(T.sets.map((s) => s.drawn)),
    has = (...k: Theirs["sets"][number]["drawn"][]) => k.some((q) => kinds.has(q)),
    long = has("bars", "pieces", "bins");
  if (all.some((r) => !Number.isFinite(r.v) || !Number.isFinite(r.at) || r.at < (T.along.scale === "names" ? 0 : -Infinity)))
    return { cant: "One of its readings has no place on the axis we read, so it stays as your own picture." };
  if (T.up.scale === "names") return { cant: "Its numbers don't stand on a scale, so it stays as your own picture." };
  if (long && T.up.scale === "tens")
    return { cant: "Its bars stand on a scale that goes up in tens, which has no nought for them to start from, so it stays as your own picture." };
  if (long && T.up.scale === "dates") return { cant: "Its bars are as long as dates, which have no nought, so it stays as your own picture." };
  if (kinds.has("boxes") && kinds.size > 1) return { cant: "It has other marks over its boxes, so it stays as your own picture." };
  if (T.missing?.length) return { cant: `It has ${T.missing[0]}, which we can't draw again, so it stays as your own picture.` };
  if (T.sets.length > 1 && T.sets.some((s) => !s.name))
    return { cant: "Some of its sets have no name we can read, so it stays as your own picture." };
  if (new Set(names).size < names.length) return { cant: "Two of its sets have the same name, so it stays as your own picture." };
  const lines = T.sets.filter((s) => s.drawn.startsWith("line")).length;
  if (lines > LINES) return { cant: `It has ${lines} lines, too many to name each one, so it stays as your own picture.` };
  if (long && T.sets.length > WOVEN)
    return { cant: `Its bars are in ${T.sets.length} sets, too many to tell apart, so it stays as your own picture.` };
  if (has("dots") && T.sets.length > DOTTED)
    return { cant: `Its dots are in ${T.sets.length} sets, too many to tell apart, so it stays as your own picture.` };

  /* Bars are read by their length, so ours start at nought wherever theirs started. Everything else keeps their ends. */
  const told: string[] = [],
    /** The same, for anybody who reads the page the graph ends up on. */ notes: string[] = [],
    tell = (them: string, anybody: string) => (told.push(them), notes.push(anybody));
  let [lo, hi] = T.up.ends;
  const raised = long ? fromNought(T) : null;
  if (raised || (long && Math.abs(T.base ?? 0) > 0.01 * Math.abs(hi - lo))) {
    const from = T.base && Math.abs(T.base) > 0.01 * Math.abs(hi - lo) ? T.base : Math.abs(lo) < Math.abs(hi) ? lo : hi;
    // Read to the pixel, a scale from 0 can come out as from 0.0001.
    if (Math.abs(from) > 0.01 * Math.abs(hi - lo)) {
      const start = number(Number(from.toPrecision(3)), decimals(String(Number(from.toPrecision(3))))),
        why = "so twice the length is twice the amount.";
      tell(`Your bars start at ${start}. Ours start at 0, ${why}`, `The original bars start at ${start}. These start at 0, ${why}`);
    }
    if (raised) [lo, hi] = raised.ends;
  }
  const scaled = (v: number): number => (T.up.scale === "tens" ? Math.log10(v) : v),
    /** From a height on their plot to the same number's height on ours. */
    moved = (p: number): number => {
      const [a, b] = T.up.ends.map(scaled) as [number, number],
        [c, d] = [lo, hi].map(scaled) as [number, number];
      return (a + p * (b - a) - c) / (d - c);
    };

  /* A box's line ends short of its loose dots. */
  const at = placesOf(T),
    onUp = (p: { x: number; y: number }): number => {
      const [a, b] = T.up.ends.map(scaled) as [number, number],
        v = a + (T.lying ? p.x : 1 - p.y) * (b - a);
      return Number((T.up.scale === "tens" ? 10 ** v : v).toPrecision(5));
    },
    arms = (["w0", "w1"] as const).map((part) => all.map((r) => (at(r.row, part) ? onUp(at(r.row, part)!) : null))),
    loose = (T.loose ?? []).flatMap((d) => [all.findIndex((r) => r.row === d.row), onUp(d)]);
  if (T.words?.length) {
    const some = T.words.slice(0, 3).map((w) => `"${w}"`),
      more = T.words.length - some.length,
      said = more ? `${some.join(", ")} and ${more} more` : some.length > 1 ? `${some.slice(0, -1).join(", ")} and ${some.at(-1)}` : some[0],
      them = T.words.length > 1 ? "them" : "it";
    tell(`Your graph also says ${said}. Ours leaves ${them} out.`, `The original graph also says ${said}. This one leaves ${them} out.`);
  }
  if (T.uneven) tell("Your boxes differ in width. Ours are all one width.", "The original boxes differ in width. These are all one width.");
  const { cols, spotted } = columns(T, all, arms),
    head = (c: Theirs["cols"][number]) => table.head[T.cols.indexOf(c)] ?? "",
    upName = T.sets[0]!.drawn === "boxes" ? shared(["b0", "b2", "b4"].map((c) => head(c as "b0"))) : head("v"),
    // Words the reader puts where the graph has none.
    alongName = /^(?:across|name)$/i.test(head("at")) ? "" : head("at"),
    one =
      squash(says.oneIs ?? "") ||
      (T.cols.includes("set") && !/^(?:set|line)$/i.test(head("set")) ? low(headingUnit(head("set")).short) : kindOf(T.sets.map((s) => s.name))),
    m = measured(upName),
    u = m.unit ? afterNumber(m) : headingUnit(upName).unit,
    unit = u && (/^[%£$€°]/.test(u) || u.length <= 5) && T.up.scale !== "dates" ? u : undefined,
    steps = T.along.scale === "names" ? T.along.names!.map((n) => n.name) : undefined,
    // 1998 is a year and 1,998 is a number of things.
    years =
      T.along.scale === "numbers" && T.along.ends.every((v) => v > 1500 && v < 2200) && (/year/i.test(alongName) || !headingUnit(alongName).unit),
    /** No more decimals than the picture could be read to. */
    carried = table.rings?.fine.y ? Math.max(0, Math.floor(1e-9 - Math.log10(2 * table.rings.fine.y))) : 9,
    n: Numbers = {
      names,
      inOrder: true,
      row: all.map((r) => r.set),
      at: {
        v: all.map((r) => r.at),
        dp: near?.dp ?? Math.max(...all.map((r) => (T.along.scale === "numbers" || T.along.scale === "tens" ? decimals(r.says) : 0))),
        ...(T.along.scale === "dates" ? { date: true } : {}),
        ...(steps ? { steps } : {}),
        ...(years && all.every((r) => Number.isInteger(r.at)) ? { said: [...new Set(all.map((r) => r.at))].sort((a, b) => a - b).map(String) } : {}),
        ...(all.some((r) => r.to !== undefined)
          ? { said: [...new Map([...all].sort((a, b) => a.at - b.at).map((r) => [r.at, r.says])).values()] }
          : {}),
      },
      v: all.map((r) => r.v),
      dp: Math.max(...all.map((r) => decimals(String(r.v)))),
      from: table.from,
      notes: [],
    },
    text = `${says.text ?? paper?.text ?? ""}`,
    strong = [...new Set((says.strong ?? []).map((q) => meant(names, q)).filter((k) => k >= 0))],
    places = steps ? [...new Set((says.strong ?? []).map((q) => meant(steps, q)).filter((k) => k >= 0))] : [],
    dark = names.length > 1 ? first(names, strong, says.title ?? "") : [],
    darkAt = steps && !dark.length ? first(steps, places, says.title ?? "") : [];
  const data: PlotData = { rows: all.length, cols },
    set: NonNullable<Recipe["set"]> = {
      theirs: true,
      shape: has("dots") && !has("line", "line with marks") ? "cloud" : "lines",
      drawn: T.sets.map((s) => s.drawn),
      lying: T.lying,
      wide: T.wide,
      alongIs: T.along.scale,
      along: [...T.along.ends],
      upIs: T.up.scale,
      up: [lo, hi],
      ...(steps ? { spots: T.along.names!.map((q) => q.at) } : {}),
      inOrder: true,
      // Fine enough that a rounded number still stands where its mark does.
      dp: Math.min(
        Math.max(figuresOf(n, text, unit), T.up.scale === "numbers" ? Math.min(n.dp, Math.ceil(-Math.log10(0.03 * Math.abs(hi - lo)) - 1e-9)) : 0),
        carried,
      ),
      ...(years ? { years: true } : {}),
      ...(unit ? { unit } : {}),
      ...(n.at!.said ? { stepsSaid: n.at!.said } : {}),
      ...(darkAt.length ? { darkAt: darkAt.map((k) => steps![k]!) } : {}),
      ...(spotted ? { spotted: true } : {}),
      ...(loose.length ? { loose } : {}),
      ...(T.sets.some((s) => s.dash) ? { dashes: T.sets.map((s) => s.dash ?? "") } : {}),
      ...(T.guides?.some((q) => q.dash) ? { guideDashes: T.guides.map((q) => q.dash ?? "") } : {}),
      ...(T.heading ? { heading: T.heading } : {}),
      // Their own words along the scales, and none where they wrote none.
      ...(T.titles ? { titles: [T.titles.along, T.titles.up] } : {}),
    };
  (T.guides ?? []).forEach((q, i) => {
    if (q.name) set[`guideName${i}`] = q.name;
    set[`guide${i}`] = q.pts.flatMap(([x, y]) => (T.lying ? [moved(x), y] : [x, 1 - moved(1 - y)])).map((v) => Math.round(v * 1e5) / 1e5);
  });
  T.sets.forEach((s, i) => {
    if (s.path) set[`path${i}`] = s.path.flatMap(([x, y]) => (T.lying ? [moved(x), y] : [x, 1 - moved(1 - y)])).map((v) => Math.round(v * 1e4) / 1e4);
  });
  if (says.note) Object.assign(set, noteAt({ note: says.note, kind: "lines" }, n));
  const base: Recipe = {
    v: 1,
    form: "asked",
    set,
    table: "T1",
    y: ["v"],
    by: "name",
    names: { v: capital(upName), at: capital(alongName), row: one },
    title: "",
    minis: [],
    facts: [],
    stated: [],
    from: table.from,
    origin: "code",
    misses: [],
    ...(notes.length ? { notes } : {}),
    ...(dark.length ? { strongs: dark.map((k) => names[k]!) } : {}),
  };
  // Its own heading is the student's own words, numbers and all.
  const theirWords = [...(table.over ?? []), table.caption ?? ""].join(" "),
    with1 = (title: string, more = "") =>
      worded({ ...base, set: { ...set } }, data, { title, note: says.note?.text ?? "", tested: says.tested ?? "" }, n, `${text} ${more}`, paper);
  if (squash(says.title ?? "")) {
    const got = with1(squash(says.title!).replace(/(?<![.\d])\.$/, ""));
    return isCant(got) ? got : { g: { recipe: got.recipe, data }, told };
  }
  // With no title from the write-up it wears its own: its heading, its caption, or what it measures.
  for (const t of [
    table.over?.[0],
    table.caption?.replace(/^\s*fig(?:ure|\.)?\s*[\d.]+\s*[:.\-\u2013]?\s*/i, "").split(/(?<=[.!?])\s/)[0],
    /^value$/i.test(upName) ? "" : /[([]/.test(upName) ? headingUnit(upName).short : upName,
    "Your graph",
  ]) {
    const title = squash(t ?? "").replace(/\.$/, "");
    // A caption cut at the end of its first line stops in the middle of a sentence.
    if (/\s(?:the|an?|of|to|in|on|for|and|or|by|with|from|at|as|using|between|is|are|was|were)$|[a-z]-$/i.test(title)) continue;
    if (!title || title.split(/\s+/).length > PLOT_LIMITS.titleMost) continue;
    const got = with1(capital(title), theirWords);
    if (!isCant(got)) return { g: { recipe: got.recipe, data }, told };
  }
  return { cant: "No words we have fit over it, so it stays as your own picture." };
}

const low = (t: string): string => (/^[A-Z][a-z]/.test(t) ? t[0]!.toLowerCase() + t.slice(1) : t);
/** "Score lowest (%)" and "Score highest (%)" are both of "Score (%)". */
function shared(heads: readonly string[]): string {
  const { unit } = headingUnit(heads[0]!),
    bare = heads.map((h) => squash(headingUnit(h).short).replace(/\s*\b(?:lowest|highest|median)(?=\s*(?:\(|$))/i, "")),
    name = bare.every((b) => b === bare[0]) ? bare[0]! : "";
  return `${name || "Value"}${unit ? ` (${unit})` : ""}`;
}

/** The rows of the picture. `spotted` says a mark's place along the axis isn't given by its number or its name alone. */
function columns(T: Theirs, all: readonly Reading[], arms: readonly (number | null)[][]): { cols: PlotData["cols"]; spotted: boolean } {
  const at = placesOf(T),
    whole = (name: string, v: (number | null)[], least = 0): PlotData["cols"][number] => {
      const real = v.filter((q): q is number => q !== null && q !== 0).map(Math.abs),
        small = real.length ? Math.min(...real) : 1,
        dp = Math.min(
          100,
          Math.max(
            least,
            ...v.map((q) => (q === null ? 0 : decimals(q.toString().includes("e") ? "" : String(q)))),
            small < 0.001 ? 4 - Math.floor(Math.log10(small)) : 0,
          ),
        );
      return { name, type: "number", dp, v: v.map((q) => (q === null ? null : Math.round(q * 10 ** dp))) };
    },
    out: PlotData["cols"] = [{ name: "name", type: "group", levels: T.sets.map((s) => s.name), v: all.map((r) => r.set) }],
    steps = T.along.names;
  out.push(
    steps
      ? { name: "at", type: "group", levels: steps.map((n) => n.name), v: all.map((r) => r.at) }
      : T.along.scale === "dates"
        ? { name: "at", type: "date", v: all.map((r) => r.at) }
        : whole(
            "at",
            all.map((r) => r.at),
            Math.max(...all.map((r) => decimals(r.says.split(" to ")[0]!))),
          ),
  );
  out.push(
    whole(
      "v",
      all.map((r) => r.v),
    ),
  );
  /* A mark beside its name's place, as grouped bars are, or beside its number. */
  const f = (v: number) => (T.along.scale === "tens" ? Math.log10(v) : v),
    [a, b] = T.along.ends.map(f) as [number, number],
    spot = all.map((r) => {
      const p = at(r.row, r.five ? "b2" : "v");
      return p ? (T.lying ? p.y : p.x) : null;
    }),
    own = all.map((r) => {
      if (steps) return steps[r.at]!.at;
      const p = (f(r.at) - a) / (b - a);
      return T.lying ? 1 - p : p;
    }),
    beside = all.some((r) => T.sets[r.set]!.drawn === "bars" || T.sets[r.set]!.drawn === "pieces" || steps),
    spotted = beside && spot.every((p) => p !== null) && spot.some((p, i) => Math.abs(p! - own[i]!) > 0.002);
  if (spotted) out.push({ name: "spot", type: "number", dp: 5, v: spot.map((p) => Math.round(p! * 1e5)) });
  if (T.joins.length) {
    const on = new Set(T.joins.map(([, q]) => q));
    out.push({ name: "on", type: "number", dp: 0, v: all.map((r) => (on.has(r.row) ? 1 : 0)) });
  }
  const some = (name: string, get: (r: Reading) => number | undefined) => {
    const v = all.map((r) => get(r) ?? null);
    if (v.some((q) => q !== null)) out.push(whole(name, v));
  };
  some("lo", (r) => (r.five || r.lo === undefined ? undefined : Number(r.lo.toPrecision(8))));
  some("hi", (r) => (r.five || r.hi === undefined ? undefined : Number(r.hi.toPrecision(8))));
  some("to", (r) => r.to);
  for (const k of [0, 1, 3, 4]) some(`b${k}`, (r) => r.five?.[k]);
  arms.forEach((v, k) => v.some((q) => q !== null) && out.push(whole(`w${k}`, v)));
  return { cols: out, spotted };
}
