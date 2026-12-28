import { ownEnds } from "@/components/graphs/draw/scale";
import { asMany } from "./as-many";
import { offersOf } from "./offers";
import { drawn, plural, rowsOf, type Checked } from "@/components/graphs/draw";
import { figure } from "@/components/graphs/draw/figure";
import { fill } from "@/components/graphs/draw/text";
import { formOf, LIST, read } from "./forms/all";
import { unitsAgree } from "./forms/kit";
import type { Offer } from "./forms/types";
import { graphOf } from "./graph5";
import { luckily } from "./luckily";
import { parseDay, squash } from "./num";
import { singularOf } from "./forms/ones";
import { personLike } from "./person";
import { paperOf, type Paper } from "./paper";
import { EYE_RULES, eyeMessage, type EyeAnswer, type EyePart, type Printed } from "./eye-ask";
import { besideMain, type MainAnswer, mainOf, resultSaid } from "./main-ask";
import { among } from "./asked-among";
import { around, wordsIn } from "./snap";
import { rightWords } from "./proven";
import { saidAs } from "./said-as";
import { raisedWords } from "./raised-words";
import { leftOut } from "./asked-file";
import type { Numbers } from "./asked-numbers";
import { theRest } from "./asked-rest";
import { measured } from "./measure";
import { isDistance, written } from "./written";
import { marksOf, names, shapeOf, steps } from "@/components/graphs/draw/asked/marks";
import type { RawTable } from "./read";
import type { Material } from "./read-all";
import type { Table } from "./table";
export { EYE_RULES, EyeSchema, eyeMessage, type EyeAnswer, type EyePart, type EyeQuestion, type Printed } from "./eye-ask";
export { MAIN_RULES, MainSchema, mainMessage, type MainAnswer, type MainQuestion } from "./main-ask";

/**
 * The last look. Code draws at most four finished pictures of the one plan, Haiku sees them as a reader will, and the one that shows the finding is kept.
 *
 *   const list = candidates(material, paper, plan, await askedGraph(material, paper, plan));
 *   const ask = eyeAsk(plan, paper, list);           // EYE_RULES, and one user message with a slot for each picture
 *   const shown = chosen(list, answer);              // the graph, or one line for Haiku on what was wrong
 *
 * Code never puts a picture of another measure in front of Haiku, never says which it would take, and never argues with what Haiku saw.
 *
 * One thing isn't Haiku's to choose. Where the report holds the student's own graph of the same numbers, the picture that opens first keeps its shape (first.ts), and
 * the others only wait to be swapped to.
 */

/** The parts of a plan that are read here. asked-plan.ts holds the whole of it. */
export type EyePlan = {
  finding: string;
  proof: string;
  kind: string;
  title: string;
  measure: string;
  across: string[];
  acrossName: string;
  rows: { name: string; values: string[] }[];
  file: {
    table: string;
    x: string;
    y: string[];
    by: string;
    how: string;
    over?: string;
    leaveOut?: { column: string; values: string[] }[];
    called?: { value: string; name: string }[];
  };
  strong: string[];
  limit?: { low: string; high: string; name: string; on: string };
  note: { text: string; on: string; at: string };
  oneIs: string;
  tested: string;
  /** The codes of the special pictures that Haiku said show its proof, out of the list it was sent. */
  also?: string[];
};
export type AskedAnswer =
  | {
      g: Checked;
      /** It keeps the shape of the student's own graph of these numbers, which was found in the report. No picture of another shape may open instead. */ keeps?: true;
      /** The plan as asked, where that has another shape than the student's own graph. */ other?: Checked;
      /** The same picture with its whole set on it, where the plan copied the two or three rows the write-up speaks of and the file has the others (asked-rest.ts). */
      whole?: Checked;
      /** The title as it stands, where one of its numbers gave way to the file's own. */ title?: string;
      /** For the student, a sentence each: what is different from their own graph, or that none could be told to be this one. */ told?: string[];
      /** Those of them that are about the title, which every picture of the plan stands under. */ titled?: string[];
    }
  | { cant: string };
type AskedOf = (
  material: Material,
  paper: Paper,
  plan: EyePlan,
  theirs: readonly RawTable[],
  given?: Numbers,
) => { g: Checked; told?: string[]; title?: string } | { cant: string };
/** The one join with asked.ts, which draws a plan exactly as it stands, and with first.ts, which holds it against the student's own graph of the same numbers. */
export async function askedGraph(material: Material, paper: Paper, plan: EyePlan): Promise<AskedAnswer> {
  const { askedOf } = (await import("./asked")) as unknown as { askedOf?: AskedOf },
    graphs = material.graphs ?? [];
  if (!askedOf) return { cant: "Nothing draws a plan as asked yet." };
  const asked = askedOf(material, paper, plan, graphs),
    rest = theRest(plan, paper),
    all = rest && askedOf(material, paper, { ...plan, rows: rest.rows }, [], rest.n);
  const titled = "told" in asked && asked.told?.length ? { titled: asked.told } : {};
  // Two rows are too few for a cloud, and the nine that the file has aren't.
  if ("cant" in asked) return all && "g" in all && !graphs.length ? { ...all } : asked;
  const whole = all && "g" in all ? { whole: all.g } : {};
  if (!graphs.length) return { ...asked, ...titled, ...whole };
  const { firstView } = await import("./first"),
    { title, strong, note, tested, oneIs } = plan,
    { views, theirs, cant } = firstView([asked.g], graphs, { title, strong, note, tested, oneIs, text: material.wrote ?? material.text }),
    first = views[0];
  if (cant || !first) return { cant: HELD };
  const said = [...(asked.told ?? []), ...first.told],
    told = { ...(said.length ? { told: said } : {}), ...titled, ...(asked.title ? { title: asked.title } : {}) };
  if (!theirs) return { g: asked.g, ...told, ...whole };
  return { g: first.g, keeps: true, ...(views[1] ? { other: views[1].g } : {}), ...told };
}
/** For Haiku, whose next plan may be of other numbers. */
const HELD =
  "The report already has the student's own graph of these numbers. It can't be drawn again in its own shape, so it stays as it is. Ask for a graph of other numbers that prove a finding, or for none.";

/* ---------------- 1. the pictures ---------------- */

export type Tell = { about: "title" | "picture" | "luck"; says: string };
export type Candidate = {
  /** "A" to "D": what Haiku calls it. */ letter: string;
  from: "asked" | "every record" | "special";
  g: Checked;
  /** For the student: why readers aren\u2019t offered \u201cCould it be luck?\u201d though they might look for it, and how it differs from their own graph. */ told?: string;
  /** The same, line by line, with what each line is about: once the student has written another title, what was said of the old one is no longer true. */ tells?: Tell[];
  /** It keeps the shape of the student's own graph of these numbers. */ keeps?: true;
  /** The student's own graph of these numbers has another shape. This one is only for swapping to, and never opens first. */ waits?: true;
  /** Code offered it and nobody asked for it. "less" where the plan's own picture has a number that it doesn't hold: it opens only where the plan's own doesn't show the finding. */
  offered?: "as much" | "less";
  /** Why the plan itself couldn't be drawn, where this is a special picture in its place: Haiku has to hear it before it plans again. */ instead?: string;
};
const MOST = 4,
  /** Whether one line has the words of the other in it, whole words only: "6" isn't in "16 trays". */
  has = (line: string, words: string): boolean => !!clean(words) && ` ${clean(line)} `.includes(` ${clean(words)} `),
  clean = (s: string): string =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}%.]+/gu, " ")
      .replace(/\.(?=\s|$)/g, "")
      .trim();

/** At most four finished pictures under the plan's own title: the one as asked, the same numbers with every record drawn, and the special kinds that draw the very columns the plan measures. */
export function candidates(all: Material, paper: Paper, plan0: EyePlan, asked: AskedAnswer): Candidate[] {
  // Every picture stands under the one title, and has the rows the plan leaves in.
  const plan = "g" in asked && asked.title ? { ...plan0, title: asked.title } : plan0,
    material = leaving(all, plan);
  // What can't be drawn as asked has a special picture in its place, the one Haiku asked for by its code or those code offers. The student's own graph of these numbers stays as it is, and nothing is offered for it.
  if ("cant" in asked)
    return unlike(
      [...named(material, paper, plan, true).slice(0, 1), ...(asked.cant === HELD ? [] : offered(material, paper, plan).map((q) => q.g))]
        .filter((g) => bornOut(all, g))
        .map((g) => ({ from: "special" as const, g: inPlanWords(raisedWords(rightWords(g, material)), plan, material), instead: asked.cant })),
    )
      .slice(0, MOST)
      .map((c, k) => ({ letter: "ABCD"[k]!, ...c }));
  const first = rightWords(asked.g, material),
    // Their own graph drawn again can go under its own words where the plan's don't hold for it, and every other picture has the plan's.
    own = asked.other ? rightWords(asked.other, material) : first,
    every = everyRecord(material, paper, plan),
    // A picture with the rows the plan leaves out is of other numbers.
    out = leftOut(all.tables, plan.file),
    same = (g: Checked) => (!out.gone || drawn(g) === out.stay) && !recounted(material, plan, g),
    // Not where Haiku asked for it by its code and it says itself which rows it sets aside, nor where they are its two ends: from the budgeted profit to the actual one.
    own1 = (g: Checked) => same(g) || (setsAside(g, plan) && !recounted(material, plan, g)),
    list: Omit<Candidate, "letter">[] = [
      {
        from: "asked",
        g: first,
        ...(asked.keeps ? { keeps: true as const } : {}),
        tells: (asked.told ?? []).filter((says) => !asked.titled?.includes(says)).map((says): Tell => ({ about: "picture", says })),
      },
      ...(asked.other ? [{ from: "asked" as const, g: own }] : []),
      ...(every ? [{ from: "every record" as const, g: raisedWords(every) }] : []),
      ...(asked.whole ? [{ from: "every record" as const, g: rightWords(asked.whole, material) }] : []),
      ...[
        ...named(material, paper, plan).filter(own1),
        ...special(material, plan, columnsOf(material, plan, every), addedUp(asked.g)).filter(same),
      ].map((g) => ({
        from: "special" as const,
        g: inPlanWords(raisedWords(rightWords(g, material)), plan, material),
      })),
      ...offered(material, paper, plan, asked.g)
        .filter((q) => own1(q.g))
        .map((q) => ({
          from: "special" as const,
          g: inPlanWords(raisedWords(rightWords(q.g, material)), plan, material),
          offered: q.less ? ("less" as const) : ("as much" as const),
        })),
    ];
  return asMany(
    unlike(list.filter(({ g }) => g === first || clean(fill(g.recipe.title, g.recipe)) === clean(fill(own.recipe.title, own.recipe)))).slice(0, MOST),
  ).map((c, k) => ({
    letter: "ABCD"[k]!,
    ...withLuck(c, material, asked.titled ?? []),
    ...(asked.keeps && !c.keeps ? { waits: true as const } : {}),
  }));
}

/** The plan's words where the headings of a special picture's columns fall short. A picture of ratings from 1 to 7 has every step of them along its scale and no nought: the plan's words say so where the heading of a column doesn't, and the write-up has to say it too. */
export function inPlanWords(g: Checked, plan: EyePlan, material: Material): Checked {
  const names = { ...g.recipe.names };
  // A heading that is only a sign, "I" or "2Theta", takes the name the plan gives that very column.
  for (const [k, name] of Object.entries(names)) {
    if (!/^(?:\p{L}{1,2}|\d\p{L}+)$/u.test(name)) continue;
    const y = plan.file.y.length === 1 && name === plan.file.y[0],
      called = plan.file.called?.find((q) => q.value === name && clean(q.name) !== clean(name))?.name,
      own = called ?? (y ? plan.measure : name === plan.file.x ? plan.acrossName : "");
    if (own && own.length <= 60) names[k] = own;
  }
  for (const c of g.data?.cols ?? []) {
    const name = names[c.name],
      had = (c.v ?? []).flatMap((v) => (typeof v === "number" ? [v / 10 ** (c.dp ?? 0)] : [])),
      ends = name && clean(plan.measure).startsWith(`${clean(name)} `) ? ownEnds(plan.measure, had) : null;
    if (!ends || ownEnds(name!, had)) continue;
    const said = new RegExp(`\\b${ends[0]}\\b[^\\d.]{1,40}\\b${ends[1]}\\b`);
    if (said.test(material.wrote ?? material.text)) names[c.name] = `${name}, ${ends[0]} to ${ends[1]}`;
  }
  return { ...g, recipe: { ...g.recipe, names } };
}
/** Whether each number of the title is printed on the picture or stands in the write-up. A plan refused for a title that says 420, which is in neither, has no picture under those words. */
function bornOut(material: Material, g: Checked): boolean {
  const all = [...written(printed(g).on.join(" | ")).map((w) => w.v), ...written(material.wrote ?? material.text).map((w) => w.v)];
  return written(fill(g.recipe.title, g.recipe).replace(DAYS, "")).every((w) =>
    all.some((v) => near({ row: "", v: w.v, dp: w.dp }, v) || near({ row: "", v: w.v, dp: w.dp }, Math.abs(v))),
  );
}
/** The files without the rows a plan leaves out: "redo" in the notes. A special picture draws a whole table, and one stem more than the plan's own is another count. */
function leaving(material: Material, plan: EyePlan): Material {
  const t = material.tables.find((q) => q.id === plan.file.table),
    Y = t?.cols.filter((c) => plan.file.y.includes(c.name) && c.num) ?? [],
    out = (plan.file.leaveOut ?? []).flatMap((l) => {
      const c = t?.cols.find((q) => q.name === l.column),
        gone = l.values.map(clean).filter(Boolean);
      // A row without its number is left out by the forms themselves, and they say so.
      return !t || !c || plan.file.y.includes(c.name)
        ? []
        : c.raw.flatMap((v, row) =>
            t.keep[row] && gone.includes(clean(v)) && Y.every((y) => Number.isFinite(y.num![row])) ? [{ row, name: "", why: `${c.name}: ${v}` }] : [],
          );
    });
  if (!t || !out.length || out.length * 2 > t.n) return material;
  const keep = t.keep.map((k, i) => (out.some((o) => o.row === i) ? 0 : k));
  return { ...material, tables: material.tables.map((q) => (q === t ? { ...t, keep, left: [...t.left, ...out] } : q)) };
}
/** Each picture once, whatever led to it. */
function unlike<C extends { g: Checked }>(all: readonly C[]): C[] {
  const seen = new Set<string>();
  return all.filter(({ g }) => {
    const is = look(g);
    return !seen.has(is) && !!seen.add(is);
  });
}
/** Whether a picture has the rows that a plan leaves out as its two ends, or says which of them it doesn't count. */
function setsAside(g: Checked, plan: EyePlan): boolean {
  const said = (plan.file.leaveOut ?? []).flatMap((l) => l.values.filter((v) => v.trim()).map(clean)),
    ends = [g.recipe.set?.from, g.recipe.set?.to, g.recipe.set?.thing].map((s) => clean(typeof s === "string" ? s : ""));
  return (
    (said.length > 0 && said.every((v) => ends.includes(v))) || (g.recipe.notes ?? []).some((n) => /\b(?:left out|set aside|counts as)\b/i.test(n))
  );
}
/** Whether "Could it be luck?" may be asked of a picture is settled on the picture as it stands (luckily.ts), whichever kind it is. */
function withLuck<C extends { g: Checked; tells?: Tell[] }>(
  c: C,
  m: Material,
  titled: readonly string[],
): Omit<C, "tells"> & Pick<Candidate, "told" | "tells"> {
  const { luck, told } = luckily(c.g, m),
    { luck: _, ...recipe } = c.g.recipe,
    { tells: own = [], ...rest } = c,
    tells: Tell[] = [
      ...[...titled, ...notShown(c.g)].map((says): Tell => ({ about: "title", says })),
      ...own,
      ...(told ? [{ about: "luck" as const, says: told }] : []),
    ];
  return {
    ...rest,
    g: { ...c.g, recipe: { ...recipe, ...(luck ? { luck } : {}) } },
    ...(tells.length ? { told: tells.map((t) => t.says).join(" "), tells } : {}),
  };
}
/**
 * A reading in the title that is in the write-up, in the graph's own unit, and that the graph doesn't show: "Fallers took 25.1 seconds" over averages of 15.7 and 12.3. It may well be right, so it stays, and
 * the student is asked. How far apart two readings are, or how many times one is the other, needn't be printed.
 */
function notShown(g: Checked): string[] {
  const r = g.recipe,
    said = r.stated.filter((s) => r.title.includes(`{${s.id}}`));
  if (!said.length) return [];
  const y = r.y[0] ?? "",
    measure = r.names[y] ?? y,
    unit = g.data?.cols.find((c) => c.name === y)?.unit ?? measured(measure).unit,
    title = fill(r.title, r),
    p = printed(g),
    seen = written([...p.on, ...p.over, ...p.under].join(" | "));
  return said
    .filter((s) => {
      const at = title.indexOf(s.text),
        w = written(s.text)[0];
      return (
        !!w &&
        at >= 0 &&
        (w.unit ? !!unit && unitsAgree(w.unit, unit) : !unit && w.dp > 0) &&
        !isDistance(title, { at, end: at + w.end }, { unit, measure }) &&
        !seen.some((q) => Math.abs(Math.abs(q.v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9)
      );
    })
    .map((s) => `The title says ${s.text}. That is in your write-up, and this graph doesn\u2019t show it. Check that the two go together.`);
}

/** "24 of 108" in the student's own words and "26 of 111" on a picture are two counts of the same thing, and a picture that counts again is of other rows. */
function recounted(material: Material, plan: EyePlan, g: Checked): boolean {
  const form = formOf(g.recipe.form),
    pair = /(?<![\d.,])(\d[\d,]*)\s(?:out\s)?of\s(?:the\s)?(\d[\d,]*)(?![\d%]|[.,]\d)/g,
    text = [material.wrote ?? material.text, plan.finding, plan.title, ...plan.rows.flatMap((r) => r.values)].join("\n"),
    theirs = [...text.matchAll(pair)]
      .map((m) => [m[1]!, m[2]!].map((t) => Number(t.replace(/,/g, ""))) as [number, number])
      .filter(([a, b]) => b >= 20 && a <= b);
  if (!form || !theirs.length) return false;
  return form.facts(read(g)).some((f) => {
    const n = Math.abs(f.value),
      of = f.of;
    if (!of || theirs.some(([a, b]) => a === n && b === of)) return false;
    return theirs.some(([a, b]) => b !== of && Math.abs(b - of) <= 0.1 * b && Math.abs(a / b - n / of) < 0.02);
  });
}

type Num = { row: string; v: number; dp: number };
/** Every number the plan copied, with the name of its row and its decimals. */
const copied = (plan: EyePlan): Num[] =>
  plan.rows.flatMap((r) =>
    r.values.flatMap((t) => {
      // "24/01/2025" is a day, and not 24.
      const day = parseDay(t);
      if (day?.grain === "day") return [{ row: r.name, v: day.d, dp: 0 }];
      const s = /[-\u2212]?\d[\d,]*(?:\.\d+)?(?:e[-+]?\d+)?/i.exec(t)?.[0].replace(/,/g, "").replace("\u2212", "-").toLowerCase(),
        [digits, ten] = s?.split("e") ?? [];
      return s ? [{ row: r.name, v: Number(s), dp: (digits!.split(".")[1]?.length ?? 0) - Number(ten ?? 0) }] : [];
    }),
  );
const near = (n: Num, v: number) => Math.abs(v - n.v) <= 0.5001 * 10 ** -n.dp;
/** The average and the middle of each group and each step of a picture's records, with the group's or the step's name. */
function middles(g: Checked): { name: string; all: number[] }[] {
  const d = rowsOf(g),
    col = (n?: string) => d.cols.find((c) => c.name === n),
    // A special kind keeps its records under names of its own, so there each column of names or steps may be the one that groups them.
    by = formOf(g.recipe.form) ? d.cols.filter((c) => c.v) : [col(g.recipe.by), col(g.recipe.x)],
    called = (c: (typeof by)[number], i: number) => clean(c?.levels?.[c.v?.[i] ?? -1] ?? ""),
    groups = new Map<string, number[]>();
  for (const y of d.cols.filter((c) => c.v && !c.levels && (formOf(g.recipe.form) || g.recipe.y.includes(c.name))))
    y.v!.forEach((v, i) => {
      if (v === null) return;
      const names = by.map((c) => called(c, i)),
        steps = by.map((c, k) => names[k] || `${c?.v?.[i] ?? ""}`);
      for (const [k, name] of names.entries())
        for (const key of new Set([`${name}|${k}`, ...steps.flatMap((s, q) => (q === k ? [] : [`${name}|${k}|${q}|${s}`]))]))
          groups.set(`${key}|${y.name}`, [...(groups.get(`${key}|${y.name}`) ?? []), v / 10 ** (y.dp ?? 0)]);
    });
  return [...groups].map(([key, l]) => {
    const s = [...l].sort((a, b) => a - b),
      half = s.length >> 1;
    return { name: key.split("|")[0]!, all: [l.reduce((a, b) => a + b, 0) / l.length, s.length % 2 ? s[half]! : (s[half - 1]! + s[half]!) / 2] };
  });
}
/** Whether the records of a picture give a copied number back, as their average or their middle, in the group or at the step the plan gave it for. A special kind works its own numbers out, and those are asked. */
function givesBack(g: Checked): (n: Num) => boolean {
  const form = formOf(g.recipe.form),
    facts = form ? form.facts(read(g)).map((f) => f.value) : [],
    mid = form ? [] : middles(g);
  return (n) => facts.some((v) => near(n, v)) || mid.some((q) => q.name === clean(n.row) && q.all.some((v) => near(n, v)));
}
/**
 * Whether a special picture is of what the plan measures. It is when it draws the very column the plan names. Otherwise it is when at least half of the
 * plan's own numbers are among those of its columns, or come back as the averages or the worked-out numbers of the picture.
 */
function measures(material: Material, plan: EyePlan, o: Offer, g: Checked): boolean {
  const own = material.tables.find((t) => t.id === plan.file.table),
    ys = own?.cols.filter((c) => plan.file.y.includes(c.name)) ?? [],
    y = ys[0],
    parts = [...Object.values(o.parts), ...(o.view?.y ?? [])];
  if (ys.some((c) => parts.includes(c.name))) return true;
  // A plan that counts rows names no column of numbers: a picture is of the same thing when it has the columns that stand along it and split it.
  const by = own && !plan.file.y.length ? [plan.file.x, plan.file.by].filter(Boolean) : [];
  if (by.length > 1 && o.table === own!.id && by.every((n) => parts.includes(n))) return true;
  // One that has the plan's one column and no other counts the same things as the plan does.
  if (by.length === 1 && ["", "count"].includes(plan.file.how) && o.table === own!.id && parts.length && parts.every((n) => n === by[0])) return true;
  const wanted = y?.num ? [...y.num].filter(Number.isFinite).map((v) => ({ row: "", v, dp: y.dp ?? 0 })) : copied(plan),
    all = heldBy(material, o, g);
  return wanted.length > 0 && wanted.filter((n) => all.some((v) => near(n, v))).length * 2 >= wanted.length;
}
/** Every number a special picture can answer for: its columns' own, those it works out, and the averages of its groups. */
const heldBy = (material: Material, o: Offer, g: Checked): number[] => {
  const parts = [...Object.values(o.parts), ...(o.view?.y ?? [])];
  return [
    ...material.tables
      .filter((t) => t.id === o.table)
      .flatMap((t) => t.cols.filter((c) => parts.includes(c.name)).flatMap((c) => [...(c.num ?? [])])),
    ...workedOut(g),
  ].filter(Number.isFinite);
};
const workedOut = (g: Checked): number[] => [
  ...(formOf(g.recipe.form)
    ?.facts(read(g))
    .map((f) => f.value) ?? []),
  ...middles(g).flatMap((q) => q.all),
];
const holdsAll = (material: Material, plan: EyePlan, o: Offer, g: Checked): boolean => {
  const wanted = copied(plan),
    all = wanted.length ? heldBy(material, o, g) : [];
  return !plan.file.y.length && wanted.length > 0 && wanted.every((n) => all.some((v) => near(n, v)));
};
/**
 * Whether the plan's words for its measure are true of a special picture's scale: where it draws the very columns the plan measures and no other, or columns that
 * hold the copied numbers or their averages. "Gain, after minus before" is no name for the two tests a gain is worked out of, nor "share labelled correctly" for a loss.
 */
function sameScale(material: Material, plan: EyePlan, o: Offer): boolean {
  const t = material.tables.find((q) => q.id === o.table),
    beside = [plan.file.x, plan.file.by].map(clean),
    drawn = [...Object.entries(o.parts).flatMap(([part, n]) => (BESIDE.test(part) ? [] : [n])), ...(o.view?.y ?? [])],
    Y = (t?.cols ?? []).filter((c) => drawn.includes(c.name) && c.type === "number" && !(plan.file.table && beside.includes(clean(c.name)))),
    asked = plan.file.table === t?.id ? plan.file.y.map(clean) : [];
  if (asked.length) return Y.every((c) => asked.includes(clean(c.name)));
  const wanted = copied(plan),
    held = Y.flatMap((c) => [...(c.num ?? [])]).filter(Number.isFinite);
  if (!wanted.length || !held.length) return true;
  const g = Y.map((c) => [...(c.num ?? [])].filter(Number.isFinite)),
    groups = (t?.cols ?? []).filter((c) => c.levels && c.lv && c.levels.length <= 40),
    all = [
      ...held,
      ...g.map((l) => l.reduce((a, b) => a + b, 0) / l.length),
      ...Y.flatMap((c) =>
        groups.flatMap((by) =>
          by.levels!.map((_, k) => {
            const l = [...(c.num ?? [])].filter((v, i) => by.lv![i] === k && Number.isFinite(v));
            return l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN;
          }),
        ),
      ),
    ];
  return wanted.filter((n) => all.some((v) => near(n, v))).length * 2 >= wanted.length;
}
/** What an average was taken over, said by a number of things: "across all five dyes", "over 12 trials". */
const ACROSS =
  /,?\s+(?:across|over|averaged (?:across|over)) (?:all |the |all of the )*(?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?!(?:seconds?|minutes?|hours?|days?|nights?|weeks?|months?|terms?|years?)\b)[a-z]+(?: [a-z]+s)?(?=$|[,;.)]| \()/i;
/** "Mean jump height across students": the name of one number for them all. A picture with a mark for each student draws their own heights. */
const OVER_THEM = /^(?:mean|average|median)\s+(.+?),?\s+(?:across|over|of)\s+(?:all\s+)?(?:of\s+)?(?:the\s+)?(?:\d+\s+)?(\p{L}+)(?=$|[,;(]|\s+\()/iu;
const eachOwn = (measure: string): string => {
  const m = OVER_THEM.exec(measure),
    who = m ? singularOf(m[2]!.toLowerCase()) : "";
  return m && who !== m[2]!.toLowerCase() && personLike(who)
    ? `${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1)}${measure.slice(m[0].length)}`
    : measure;
};
/** "15 Aug", whose 15 is no reading. */
const DAYS = /\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)[a-z]*(?: \d{4})?\b/g;
/** An aside in brackets with a comma in it at the end, "(plot B on day 4, five)", which the older half would cut in two. */
const ASIDE = /\s*\([^()]*,[^()]*\)\s*$/;
/** A plan as the older half of the engine reads one. */
function inOldWords(plan: EyePlan) {
  // Of averages, counts and shares a mark is one group, and a row of the file isn't: "11 tenure groups have no answer" was said of 11 people.
  // Nor is a mark of a picture of every record a "group mean", which is the word for a row that the plan copied.
  const one =
    (plan.file.table && ["average", "median", "sum", "count", "share"].includes(plan.file.how)) ||
    /\b(?:mean|average|median)s?$/i.test(squash(plan.oneIs))
      ? "reading"
      : plan.oneIs.replace(/^(?:one|an?|each|every)\s+/i, "") || "reading";
  return {
    finding: plan.finding,
    kind: plan.kind,
    // "Average fade score across all five dyes" is the average's name, and no dot of a dye's own is across them all.
    measure: eachOwn(/\b(?:average|mean|median)\b/i.test(plan.measure) ? plan.measure.replace(ACROSS, "") : plan.measure).replace(ASIDE, ""),
    across: [] as string[],
    acrossName: plan.acrossName,
    rows: [] as EyePlan["rows"],
    rowIs: one,
    rowsAre: plural(one, 2),
    strong: plan.strong.slice(0, 2),
    // A line the finding speaks of stays in every picture of these numbers. A range has no place in the old words.
    limit:
      plan.limit?.low && plan.limit.low === plan.limit.high
        ? { value: plan.limit.low, name: plan.limit.name, on: plan.limit.on }
        : { value: "", name: "", on: "" },
    title: plan.title,
    // A note is about one mark of the picture that was asked for, and another picture may not have that mark.
    note: { text: "", on: "", at: "" },
    tested: plan.tested,
    file: { table: "", form: "", x: "", y: [] as string[], by: "" },
  };
}
/**
 * The special pictures that Haiku named by their codes, where they are of what the plan measures. Beside the plan's own picture, one on another scale has to hold
 * every number the plan copied and no measure it left out: the two classes' gains aren't in the tests of one class. `alone` where the plan itself can't be drawn.
 */
function named(material: Material, paper: Paper, plan: EyePlan, alone = false): Checked[] {
  const offers = plan.also?.length ? offersOf(material) : [];
  return (plan.also ?? []).slice(0, 2).flatMap((code) => {
    const o = offers.find((q) => q.id === code),
      old = { ...inOldWords(plan), ...(o && !sameScale(material, plan, o) ? { measure: "" } : {}) },
      made = o && graphOf(material, paper, { ...old, file: { ...old.file, form: code } }),
      g = made?.every ?? made?.plain;
    return o && g && (alone || sameScale(material, plan, o) ? measures(material, plan, o, g) : holdsAll(material, plan, o, g))
      ? [saidAs(plan, g)]
      : [];
  });
}
/**
 * The special pictures that nobody asked for, where the plan names no code: each one on the list that draws what the plan measures, under the plan's own title. Haiku asks for one in seven, and an
 * expert would have drawn more. One is left out where the title would stand over something else: a thing the plan compares isn't on it, it leaves a measure out or takes two of them apart, or it doesn't
 * hold a number of the title.
 */
function offered(material: Material, paper: Paper, plan: EyePlan, plain?: Checked): { g: Checked; less: boolean }[] {
  if (plan.also?.length) return [];
  const G = plain && read(plain),
    parts = G && ["whole", "sides", "pairs"].includes(shapeOf(G)) ? steps(G) : [],
    called = G ? (names(G).length > 1 ? names(G) : parts) : [],
    marks: Num[] = G
      ? marksOf(G).flatMap((m) =>
          m.v === null ? [] : [{ row: called[called === parts ? (m.at ?? -1) : m.row] ?? "", v: m.v, dp: G.col("v")?.dp ?? 0 }],
        )
      : copied(plan),
    // Of the title's numbers, those that the plan's own picture shows. Where there is none, every reading in it: "4.6", "75%", and not "the first 18 batches".
    seen = plain
      ? // The 15 of "15 Aug" is no reading.
        written(printed(plain).on.join(" | ").replace(DAYS, ""))
      : [],
    shown = written(plan.title)
      .filter((w) => (plain ? seen.some((q) => near({ row: "", v: w.v, dp: w.dp }, q.v)) : w.unit || w.dp))
      .map((w) => ({ row: "", v: w.v, dp: w.dp })),
    compared = [...new Set(called.length ? called : plan.rows.map((r) => r.name))].filter((n) => /\p{L}|\d/u.test(n));
  return offersOf(material).flatMap((o) => {
    if (!wholly(plan, o, compared.length)) return [];
    const [g] = named(material, paper, { ...plan, also: [o.id!] }, !plain);
    if (!g || clean(fill(g.recipe.title, g.recipe)) !== clean(plan.title) || !hasNames(g, compared)) return [];
    const facts = formOf(g.recipe.form)?.facts(read(g)) ?? [],
      // The readings themselves are only seen where the picture sets them along a line.
      along = ALONG.includes(g.recipe.form) ? middles(g) : [],
      on = written(printed(g).on.join(" | ")),
      is = (n: Num, v: number) => near(n, v) || near(n, Math.abs(v)),
      // What it works out has to be of the same thing: five titles for Castle Park aren't its fifth place, nor anybody else's five.
      of = (n: Num, words: string) => compared.length < 2 || !n.row || calls(words, n.row, compared),
      prints = (n: Num) => on.some((w) => is(n, w.v)),
      holds = (n: Num) =>
        facts.some((f) => is(n, f.value) && of(n, `${f.key} ${f.says}`)) || along.some((q) => of(n, q.name) && q.all.some((v) => is(n, v)));
    return shown.every((n) => prints(n) || (!plain && holds(n))) ? [{ g, less: !marks.every(holds) }] : [];
  });
}
/** The words that tell a name from the others: "less" and "disintegrant" of "Batch B (less disintegrant)" and "Batch A (more disintegrant)", or else those that aren't in all of the names. */
const ownWords = (name: string, all: readonly string[]): string[] => {
  const words = (n: string) => clean(n).split(" "),
    others = [...new Set(all)].filter((n) => n !== name).map(words),
    own = [...new Set(words(name))],
    alone = own.filter((w) => (w.length > 3 || /\d/.test(w)) && !others.some((l) => l.includes(w)));
  return alone.length ? alone : own.filter((w) => !others.length || !others.every((l) => l.includes(w)));
};
/** The kinds that set readings along a scale, each at its own height. */
const ALONG: readonly string[] = ["curve", "time", "control", "course", "tracks", "spans"];
/** Whether a kind draws every column the plan measures, where it draws them one by one, and on one scale where the plan sets them against each other. */
const wholly = (plan: EyePlan, o: Offer, compared: number): boolean => {
  const parts = [...Object.values(o.parts).flatMap((n) => [n, ...n.split(" | ")]), ...(o.view?.y ?? [])];
  return !(o.form === "tracks" && compared > 1) && (o.table !== plan.file.table || !parts.length || plan.file.y.every((n) => parts.includes(n)));
};
/** Whether words speak of one of the things compared: by its name without its brackets, or by a word that only it has. */
const calls = (words: string, name: string, all: readonly string[]): boolean =>
  has(words, name.replace(/\s*\([^)]*\)/g, "")) || !clean(name) || ownWords(name, all).some((w) => has(words, w));
/** Whether every thing compared is named on a picture. */
function hasNames(g: Checked, all: readonly string[]): boolean {
  const p = printed(g);
  return all.every((n) => calls([...p.over, ...p.on, ...p.under].join(" "), n, all));
}
/** The numbers a person copied, with every record behind them drawn: only where the rows of a file give each of those very numbers back. A picture as asked that draws its records already needs no second one. */
function everyRecord(material: Material, paper: Paper, plan: EyePlan): Checked | null {
  const wanted = copied(plan),
    g = graphOf(material, paper, { ...inOldWords(plan), across: plan.across, rows: plan.rows }).every;
  return g && wanted.length && drawn(g) > wanted.length && wanted.every(givesBack(g)) ? g : null;
}

/** The columns a plan measures, and those that split them, in one table. */
type Columns = { table: string; measured: string[]; split: string[] };
function columnsOf(material: Material, plan: EyePlan, every: Checked | null): Columns | null {
  const t = material.tables.find((q) => q.id === plan.file.table);
  if (t) {
    // A rate is worked out of two columns, and no special kind draws one.
    if (plan.file.over) return null;
    const col = (n: string) => t.cols.find((c) => c.name === n)?.name ?? t.cols.find((c) => clean(c.name) === clean(n))?.name,
      [x, by, ...y] = [plan.file.x, plan.file.by, ...plan.file.y].map(col);
    if ([plan.file.x, plan.file.by, ...plan.file.y].some((n, k) => n && ![x, by, ...y][k])) return null;
    const both = plan.kind === "cloud";
    return {
      table: t.id,
      measured: [both ? x : undefined, ...y].filter((c) => c !== undefined),
      split: [both ? undefined : x, by].filter((c) => c !== undefined),
    };
  }
  if (every) {
    const r = every.recipe,
      own = material.tables.find((q) => q.id === r.table),
      real = (n?: string): n is string => !!n && !!own?.cols.some((c) => c.name === n);
    if (own && r.y.every(real)) return { table: own.id, measured: r.y, split: [r.x, r.by].filter(real) };
  }
  return copiedFrom(material.tables, plan);
}
/** The columns of a table that hold every copied number, each on the row of its own name. */
function copiedFrom(tables: readonly Table[], plan: EyePlan): Columns | null {
  const num = (s: string) => clean(s).replace(/[^\d.]/g, ""),
    wide = Math.max(0, ...plan.rows.map((r) => r.values.length));
  for (const t of wide ? tables : []) {
    const name = t.cols.find((c) => plan.rows.every((r) => c.raw.some((v) => clean(v) === clean(r.name))));
    if (!name) continue;
    const measured = Array.from({ length: wide }, (_, k) =>
      t.cols.find(
        (c) =>
          c !== name &&
          plan.rows.every(
            (r) => !r.values[k]?.trim() || num(c.raw[name.raw.findIndex((v) => clean(v) === clean(r.name))] ?? "") === num(r.values[k]!),
          ),
      ),
    );
    if (measured.every((c) => c !== undefined)) return { table: t.id, measured: [...new Set(measured.map((c) => c.name))], split: [name.name] };
  }
  return null;
}
/** Parts of a special kind that say how sure a number is, or whose it is: no measure of their own. */
const BESIDE = /^(?:name|who|low|high|half|se|sd|n)$/;
/** The parts the title adds up, where the picture as asked has found one that the plan didn't pick out (asked-draw.ts). */
const addedUp = (g: Checked): string[] => {
  const at = g.recipe.set?.shape === "whole" ? g.recipe.set.darkAt : undefined;
  return Array.isArray(at) && at.length < 5 ? at.map(String) : [];
};
/** The special kinds that draw these columns and no other measure, split the same way. */
function special(material: Material, plan: EyePlan, c: Columns | null, dark: readonly string[] = []): Checked[] {
  const t = c && material.tables.find((q) => q.id === c.table);
  if (!c || !t) return [];
  const says = {
    title: plan.title,
    strong: dark.length > plan.strong.length ? dark.slice() : plan.strong.slice(0, 2),
    measure: plan.measure,
    ...(plan.tested ? { tested: plan.tested } : {}),
  };
  const fits = (o: Offer): boolean => {
    const used = Object.values(o.parts),
      asked = [...c.measured, ...c.split];
    return (
      asked.length > 0 && asked.every((n) => used.includes(n)) && Object.entries(o.parts).every(([part, n]) => asked.includes(n) || BESIDE.test(part))
    );
  };
  return LIST.flatMap((form) => {
    // A form that breaks on a table has no picture of it.
    try {
      return form
        .offers(t, material)
        .filter(fits)
        .slice(0, 1)
        .flatMap((o) => {
          const made = form.fromFile(o, says, material);
          return "g" in made ? [made.g] : [];
        });
    } catch {
      return [];
    }
  });
}
/** What a picture looks like, words aside: its marks where they stand. */
const look = (g: Checked): string => {
  const svg = figure(g, [720], { id: "l" }).drawings[0]!.svg;
  return [...svg.matchAll(/<path[^>]* d="([^"]*)"/g)]
    .map((q) => q[1]!)
    .sort()
    .join("|");
};

/* ---------------- 2. the question ---------------- */

/** Every word a person reads with a picture, by where it stands. */
export function printed(g: Checked): Printed {
  const { html, drawings } = figure(g, [720], { id: "p" }),
    { minis, ...words } = around(html);
  return { ...words, on: [...minis, ...drawings.flatMap((d) => wordsIn(d.svg, /<text\b[^>]*>([\s\S]*?)<\/text>/g))] };
}
/** What is asked of Haiku: EYE_RULES as the system's words, and one message in parts (eye-ask.ts). */
export function eyeAsk(plan: EyePlan, paper: Paper, list: readonly Candidate[]): { system: string; parts: EyePart[] } {
  return {
    system: EYE_RULES,
    parts: eyeMessage({
      finding: plan.finding,
      proof: plan.proof,
      pictures: list.map(({ letter, g }) => ({ letter, words: printed(g) })),
      // The write-up and the tables as the planner had them, without the pictures code once offered.
      paper: paperOf(paper.m).user.replace(/\n*<pictures>[\s\S]*?<\/pictures>/, ""),
    }),
  };
}

/* ---------------- 3. the choice ---------------- */

/** What is shown, and which lines were taken off it, or one line for Haiku on what was wrong. */
export type Choice =
  | { g: Checked; letter: string; off: string[]; told?: string; tells?: Tell[] }
  | { cant: string; /** What the picture would have had to hold, by the second reader. */ lacks?: string[] };
/**
 * Whether a picture goes before the plain one: it draws every record or is of the project's own kind, it shows the finding, nothing on it is untrue, and it has the
 * limit the plain one has. Asked for the best, Haiku takes the plainest. Judges who saw 31 such pairs, and weren't told which was which, would have the student show
 * the fuller one in 26 of them; told to prefer the fuller one, Haiku only finds more fault with it. So it says what each picture shows, and this chooses.
 */
const fuller = (c: Candidate, saw: EyeAnswer["pictures"][number] | undefined, plain: Checked | undefined): boolean =>
  c.from !== "asked" &&
  saw?.shows === "yes" &&
  !saw.untrue.length &&
  (!plain || ((!holdsLimit(plain) || holdsLimit(c.g)) && !sameLines(c.g, plain) && !partsPair(c.g, plain)));
/** Pictures that set one measure against another, as a cloud does. */
const AGAINST: readonly string[] = [
  "cloud",
  "curve",
  "funnel",
  "volcano",
  "agree",
  "quarters",
  "evens",
  "placed",
  "field",
  "spots",
  "places",
  "orbit",
  "thirds",
];
/** A cloud is there for what goes with what, and it draws every record already. Its two measures one under the other, each with a scale of its own, show less of that. */
export const partsPair = (g: Checked, plain: Checked): boolean =>
  plain.recipe.set?.shape === "cloud" && !AGAINST.includes(g.recipe.form) && !(g.recipe.form === "panels" && g.recipe.set?.as === "cloud");
/** Lines over the very readings that the plan's own lines already show: nothing more is on them, and the plan's own print the numbers its title speaks of. */
export const sameLines = (g: Checked, plain: Checked): boolean =>
  plain.recipe.set?.shape === "lines" &&
  (g.recipe.form === "time" || (g.recipe.form === "curve" && g.recipe.set?.kind === "line")) &&
  (plain.data?.rows ?? 0) >= (g.data?.rows ?? 0);
/** A limit, a target or a moment is drawn on it. */
const holdsLimit = (g: Checked): boolean => typeof g.recipe.set?.low === "number" || g.recipe.guide?.kind === "level";
/**
 * The graph to show: the fuller one where there is one, else the best one, or the next that shows the finding. A line of ours that Haiku found untrue is taken off; a picture that is untrue in anything else
 * isn't shown. One in the shape of the student's own graph is enough when it shows a part of the finding, for what would stand there instead is that very graph as a
 * picture, and one that has another shape than theirs never opens.
 *
 * With the second reader's answer (main-ask.ts) a picture has to show what the project found, and not only what its plan chose to show; the look's own then only
 * says what is untrue. Of 190 pictures that both read, the look never said "no" where the second reader saw the project's result, and said "partly" 16 times, 15 of
 * them of a picture that does show it.
 *
 * A picture that picks out a row among larger and smaller ones is sent back once, for a plan that says why, or picks better (asked-among.ts).
 *
 * `last` is for when no better plan is to come: the second reader calls some pictures "a piece" and names nothing that they lack. Of the six such pictures that judges have
 * seen five were fine, and without one the student has no graph at all.
 */
export function chosen(list: readonly Candidate[], looked: EyeAnswer, main?: MainAnswer, last = false): Choice {
  const answer = main ? onThePoint(looked, main, last) : looked,
    best = answer.best.trim().toUpperCase(),
    of = (c: Candidate) => answer.pictures.find((p) => p.letter.trim().toUpperCase().endsWith(c.letter));
  // Every picture has the same title, so what is wrong with it on one is wrong on all.
  const title = list[0] ? printed(list[0].g).title : "",
    lie = answer.pictures.flatMap((p) => p.untrue).find((u) => has(u.said, title) || (has(title, u.said) && clean(u.said).split(" ").length > 2));
  const own = list.find((c) => c.from === "asked"),
    plain = own?.g,
    apart = (c: Candidate): boolean => c !== own && !!plain && partsPair(c.g, plain),
    // Of two fuller ones the best goes first, then the project's own kind. One that takes a cloud's two measures apart comes last, whatever is best.
    rank = new Map(
      // One that nobody asked for and that shows less than the plan's own waits behind it, best or not.
      list.map((c) => [
        c,
        apart(c)
          ? -1
          : c.offered === "less"
            ? -0.5
            : (!lie && fuller(c, of(c), plain) ? 4 + Number(c.from === "special" && !c.offered) : 0) + (c.letter === best ? 2 : 0),
      ]),
    ),
    // Where such a one shows the finding and the cloud a piece of it, the cloud is the piece the title speaks of: what goes with what.
    // Not where this is the last word: there a picture has to lack nothing.
    enough = !last && !!own && of(own)?.shows === "partly" && !of(own)!.untrue.length && list.some((c) => apart(c) && of(c)?.shows === "yes");
  for (const c of lie ? [] : [...list].sort((a, b) => rank.get(b)! - rank.get(a)!)) {
    const saw = of(c);
    if (c.waits || !(saw?.shows === "yes" || ((c.keeps || (c === own && enough)) && saw?.shows === "partly"))) continue;
    const g = without(
      c.g,
      saw.untrue.map((u) => u.said),
    );
    const odd = g && !last ? among(g) : null;
    if (odd) return { cant: odd };
    if (g) return { g, letter: c.letter, off: saw.untrue.map((u) => u.said), ...(c.told ? { told: c.told, tells: c.tells } : {}) };
  }
  // What was wrong is said of the picture that would have opened.
  const instead = list.find((c) => c.instead)?.instead,
    held = list.some((c) => c.waits || c.keeps),
    saw = (held ? undefined : list.map(of).find((p) => p?.letter.trim().toUpperCase().endsWith(best))) ?? (list[0] && of(list[0])),
    wrong = lie ?? saw?.untrue[0],
    // True, and beside the matter: then the next plan hears what the project found.
    tells = main && saw && mainOf(main, saw.letter),
    beside = !!tells && tells.shows !== "main";
  if (main && beside && !instead && !held)
    return {
      cant: [besideMain(main, saw!.letter), ...(wrong ? [`It also says "${wrong.said}", and the source says ${wrong.source}`] : [])]
        .map(stop)
        .join(" "),
      lacks: tells.lacks.map((s) => s.trim()).filter(Boolean),
    };
  return {
    cant: [
      ...(instead
        ? [`The plan itself couldn't be drawn, for this reason: ${instead}`, "A special picture was tried in its place, and isn't shown either."]
        : ["The picture of this plan was looked at and isn't shown."]),
      ...(main && beside ? [resultSaid(main)] : []),
      ...(saw && saw.shows !== "yes" ? [`Its marks tell this: ${saw.told}`] : []),
      ...(wrong ? [`It says "${wrong.said}", and the source says ${wrong.source}`] : []),
      ...(held
        ? [
            "The report has the student's own graph of these numbers, and only its shape may be shown. Ask for a graph of other numbers that prove a finding, or for none",
          ]
        : []),
      answer.why,
    ]
      .map(stop)
      .join(" "),
  };
}
const stop = (s: string): string => s.trim().replace(/(?<![.!?]["\u201d]?)$/, ".");
/** The look's answer with what each picture shows as the second reader has it. One that the second reader says nothing of shows nothing. */
function onThePoint(looked: EyeAnswer, main: MainAnswer, last: boolean): EyeAnswer {
  const as = { main: "yes", piece: "partly", side: "no" } as const;
  return {
    ...looked,
    pictures: looked.pictures.map((p) => {
      const tells = mainOf(main, p.letter);
      if (p.shows === "no" || !tells) return { ...p, shows: "no" };
      return { ...p, shows: last && tells.shows === "piece" && !tells.lacks.some((s) => s.trim()) ? "yes" : as[tells.shows] };
    }),
  };
}
/** The same picture without the lines these quotes are from, or null where a quote is of something that can't go: the title, a scale, a name or a number of the picture's own. */
function without(g: Checked, quotes: readonly string[]): Checked | null {
  let now = g;
  for (const quote of quotes) {
    const next = lineOff(now, quote);
    if (!next) return null;
    now = next;
  }
  return now;
}
function lineOff(g: Checked, quote: string): Checked | null {
  const holds = (line?: string) => !!line && (has(line, quote) || has(quote, line)),
    p = printed(g),
    r = g.recipe;
  if (holds(p.title)) return null;
  if (holds(r.note)) {
    const { note: _n, noteOn: _o, ...rest } = r,
      { noteRow: _r, noteAt: _a, ...set } = r.set ?? {};
    return { ...g, recipe: { ...rest, ...(r.set ? { set } : {}) } };
  }
  // A name or a number the picture prints can't go without its mark.
  if (p.on.some((s) => has(s, quote))) return null;
  if (holds(r.tested)) {
    const { tested: _t, ...rest } = r;
    return { ...g, recipe: rest };
  }
  if (holds(r.chance)) {
    const { chance: _c, unclear: _u, ...rest } = r;
    return { ...g, recipe: rest };
  }
  // A line taken off the page can come back behind the press in other words, and those go too.
  let next = g;
  for (let k = 0; k < 4; k++) {
    const now = printed(next),
      lines = [...now.over, ...now.under, ...now.behind].flatMap((s) => s.split(/(?<=[.!?])\s+/)).filter(holds);
    if (!lines.length) return k ? next : null;
    // "the 5 timed sizes behind each median": the word for them is wrong, not the dots, and with no line nobody would know what those are.
    if (!k && r.set?.readingIs && lines.some((l) => /\bbehind each\b/i.test(l))) {
      const { readingIs: _w, ...set } = r.set,
        plain: Checked = { ...g, recipe: { ...r, set } },
        q = printed(plain);
      if (![...q.over, ...q.under, ...q.behind].flatMap((s) => s.split(/(?<=[.!?])\s+/)).some(holds)) return plain;
    }
    next = { ...g, recipe: { ...r, hushed: [...(next.recipe.hushed ?? []), ...lines] } };
  }
  return null;
}
