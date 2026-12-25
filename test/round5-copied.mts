/** The answer held to the source: true answers pass whole, and one made wrong on purpose is caught, whichever way it is wrong. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { again5 } from "../again5";
import { copied, type Read } from "../copied";
import { paperOf, type Paper } from "../paper";
import { unitFactor } from "../num";
import { PLOT_LIMITS } from "../recipe";
import { readAll } from "../read-all";
import { dirs, filesOf, nameOf } from "../run-samples.mts";
import { cellNumbers, written } from "../written";
import { alike } from "../alike";
import { MESSY, type Ans } from "./messy";
import { MESSY2 } from "./messy2";
import { FALSE48, NAMES48, type Named } from "./names48";
import { is, end } from "./ok";

const here = dirname(fileURLToPath(import.meta.url)),
  night = join(here, "../../.."),
  SETS = ["graphs/samples", "fresh/samples", "fresh2/samples", "fresh3/samples"].map((d) => join(night, d));
const HAIKU: Record<string, Ans> = JSON.parse(readFileSync(join(here, "haiku48.json"), "utf8"));
const size = (s: string) => s.split(/\s+/).filter(Boolean).length,
  val = (v: string) => cellNumbers(v)[0]?.v ?? written(v)[0]?.v ?? NaN,
  near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** What a typed number is worth on the graph's own scale: "39p" is 0.39 of a pound. */
const worth = (t: string, comma: boolean, unit?: string) => {
  const w = cellNumbers(t, comma)[0];
  return Math.abs((w?.v ?? val(t)) * (unitFactor(w?.unit, unit) ?? 1));
};
type Set1 = { id: string; a: Ans; paper: Paper; left?: string[]; mended?: string[]; ours: boolean };
const all: Set1[] = [];
for (const s of SETS)
  for (const d of dirs(s)) all.push({ id: nameOf(d), a: HAIKU[nameOf(d)]!, paper: paperOf(await readAll(filesOf(d, s))).paper, ours: false });
for (const c of [...MESSY, ...MESSY2])
  all.push({
    id: c.id,
    a: c.a,
    paper: paperOf(await readAll(await Promise.all(c.files))).paper,
    ours: true,
    ...(c.left ? { left: c.left } : {}),
    ...(c.mended ? { mended: c.mended } : {}),
  });

/* 1. True answers pass whole. ------------------------------------------------------------------ */

/** 11's "After Saltmere (2015–2023)" is a range Haiku worked out. The source gives none, and one of those decisions came in 2014, so the years are left off. */
const NOTED: Record<string, string[]> = {
    "11": ["name"],
    "42": ["bent"],
    "66": ["none"],
    "names a reader would know, for names in brackets": ["name", "unsure"],
    "names that hold their own numbers": ["limit"],
  },
  base = new Map<string, Read>();
let whole = 0;
/**
 * True numbers, and a title a reader couldn't check against them. 51 counts the inns, and its title says "per person". 44's title is about
 * the brightness training, and the graph only says Model A and Model B. The words are asked about once, never the numbers.
 */
const WORDS: Record<string, RegExp> = {
  /* It gives the rise to the last row but one, and stops there. */ "23": /stops at 67, and More than 24 hours is 92%/,
  "51": /per person/,
  "44": /which of Model A and Model B your title means/,
};
for (const p of all) {
  const r = copied(p.a, p.paper),
    ids = [...new Set(r.misses.map((m) => m.id))].sort();
  base.set(p.id, r);
  if (WORDS[p.id])
    is(
      `${p.id}: only its title is asked about`,
      WORDS[p.id]!.test(r.ask?.words ?? "") &&
        !r.ask!.numbers.length &&
        !r.ask!.names.length &&
        !r.ask!.left.length &&
        !r.ask!.title.length &&
        !r.ask!.shape &&
        ids.join() === "title",
      JSON.stringify(r),
    );
  else {
    is(`${p.id}: a true answer isn't asked again`, !r.ask && again5(r) === null, JSON.stringify(r.ask));
    is(`${p.id}: nothing in it is doubted`, ids.join() === (NOTED[p.id] ?? []).join(), JSON.stringify(r.misses));
  }
  if (p.a.kind === "none") {
    is(`${p.id}: no number proves it, and no graph is made`, r.plan === null);
    continue;
  }
  if (r.plan && !r.ask) whole++;
  is(
    `${p.id}: every number given is on it`,
    !!r.plan &&
      r.plan.rows.flatMap((q) => q.cells).filter(Boolean).length ===
        p.a.rows.flatMap((q) => q.values).filter((v) => v && !/^(?:n\/a|-|abs|none)$/i.test(v)).length,
  );
  // Each number as the source has it: its place says so.
  for (const q of r.plan?.rows ?? [])
    for (const c of q.cells)
      if (c)
        is(`${p.id}: ${q.name} ${c.text} says where it was found`, !!c.place && (c.place.quote !== undefined || (!!c.place.row && !!c.place.col)));
  // It is the number that was copied, and below nothing only where the answer has brackets or a minus sign: "(9.38)" in a sentence is an aside.
  if (r.plan && p.a.kind !== "dates") {
    const typed = p.a.rows.length === 1 && r.plan.rows.length > 1 ? p.a.rows[0]!.values.map((v) => [v]) : p.a.rows.map((q) => q.values);
    r.plan.rows.forEach((q, i) =>
      q.cells.forEach((c, j) => {
        const t = typed[i]?.[j] ?? "";
        if (c && !/\d:\d|\dh/.test(t))
          is(
            `${p.id}: ${q.name} has the number that was copied, ${t}`,
            near(
              Math.abs(c.v),
              worth(
                t,
                p.paper.grids.some((g) => g.comma),
                r.plan!.unit,
              ),
            ) && c.v < 0 === /^\s*\(|^\s*[£$€]?\s*[-\u2212\u2013]\s?[£$€]?\d/.test(t),
            `${c.v}`,
          );
      }),
    );
  }
  if (p.ours) {
    const said = r.plan?.leftOut ?? [];
    is(
      `${p.id}: what isn't drawn is told, and nothing else`,
      p.left ? p.left.every((l) => said.some((s) => s.includes(l))) && said.length === 1 : said.length === 0,
      said.join(" / "),
    );
    for (const m of p.mended ?? []) is(`${p.id}: ${m} stands in for a name that is nowhere`, !!r.plan?.rows.some((q) => q.name === m));
  }
}
is(
  "11: the years nobody gave are left off",
  base
    .get("11")!
    .plan?.rows.map((r) => r.name)
    .join() === "Before Saltmere,After Saltmere",
  base
    .get("11")!
    .plan?.rows.map((r) => r.name)
    .join(),
);
// "39p" beside "£1.40", and "£1.2k" beside "£950": one scale, each printed as it was typed.
for (const [id, row, v, text] of [
  ["pence beside pounds", "Beans", 0.39, "39p"],
  ["pence beside pounds", "Rice", 1.1, "£1.10"],
  ["money in thousands beside money in pounds", "Concert", 1200, "£1.2k"],
  ["money in thousands beside money in pounds", "Raffle", 950, "£950"],
] as const) {
  const c = base.get(id)?.plan?.rows.find((r) => r.name === row)?.cells[0];
  is(`${id}: ${text} stands on one scale with the rest`, !!c && near(c.v, v) && c.text === text, `${c?.v} ${c?.text}`);
}
const kinds = new Map<string, number>();
for (const p of all) kinds.set(p.a.kind, (kinds.get(p.a.kind) ?? 0) + 1);
console.log(
  `${all.length} true answers (${all.filter((p) => !p.ours).length} of Haiku's, ${all.filter((p) => p.ours).length} made up): ${whole} pass whole, ${all.filter((p) => base.get(p.id)!.ask).length} asked again, ${all.filter((p) => p.a.kind === "none").length} without a graph. ${[...kinds].map(([k, n]) => `${n} ${k}`).join(", ")}`,
);

/* 2. Answers made wrong on purpose. ------------------------------------------------------------- */

let seed = Number(process.env.SEED ?? 11);
const TRIES = Number(process.env.TRIES ?? 2);
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff,
  pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)]!;
const digit = (s: string) => {
  const at = [...s].flatMap((c, i) => (/\d/.test(c) ? [i] : [])),
    i = pick(at),
    d = String((Number(s[i]) + 1 + Math.floor(rnd() * 8)) % 10);
  return s.slice(0, i) + d + s.slice(i + 1);
};
/** What was put where it isn't true: the row, the column and the wrong number. */
type Wrong = [number, number, number][];
type Fault = (a: Ans, p: Set1) => { wrong?: Wrong; gone?: string; name?: [number, string] } | null;
const cellAt = (a: Ans) => {
    const i = Math.floor(rnd() * a.rows.length),
      j = Math.floor(rnd() * a.rows[i]!.values.length);
    return { i, j, v: a.rows[i]!.values[j]! };
  },
  digits = (v?: string) => !!v && /\d/.test(v);
const swap = (a: Ans, down: boolean): { wrong: Wrong } | null => {
  const p = cellAt(a),
    q = cellAt(a);
  if ((down ? p.j !== q.j || p.i === q.i : p.i !== q.i || p.j === q.j) || !digits(p.v) || !digits(q.v) || near(val(p.v), val(q.v))) return null;
  a.rows[p.i]!.values[p.j] = q.v;
  a.rows[q.i]!.values[q.j] = p.v;
  return {
    wrong: [
      [p.i, p.j, val(q.v)],
      [q.i, q.j, val(p.v)],
    ],
  };
};
/** Names from elsewhere in the same material, or from nowhere, that are like none of the answer's. */
const strangers = (a: Ans, p: Set1): string[] => {
  const mine = [...a.rows.map((r) => r.name), ...a.across],
    own = new Set(
      (base.get(p.id)!.plan?.rows ?? []).flatMap((r) => r.cells.flatMap((c) => (c?.place?.row ? [`${c.place.file}|${c.place.part ?? ""}`] : []))),
    ),
    l = p.paper.grids
      .filter((g) => !own.has(`${g.from.file}|${g.from.part ?? ""}`))
      .flatMap((g) => g.cells.flat())
      .filter((c) => /^[A-Z][A-Za-z]{3,}(?: [A-Za-z]+){0,2}$/.test(c));
  return [...l, "Penhallow Quay", "Zebra crossing"].filter((n) => mine.every((m) => alike(n, m) < 0.25));
};
const FAULTS: Record<string, Fault> = {
  "two numbers swapped, down": (a) => swap(a, true),
  "two numbers swapped, along": (a) => swap(a, false),
  "a digit changed": (a) => {
    const { i, j, v } = cellAt(a);
    if (!digits(v)) return null;
    const now = digit(v);
    if (near(val(now), val(v)) || Number.isNaN(val(now))) return null;
    a.rows[i]!.values[j] = now;
    return { wrong: [[i, j, val(now)]] };
  },
  "two names exchanged": (a) => {
    const p = cellAt(a),
      q = cellAt(a),
      x = a.rows[p.i]!,
      y = a.rows[q.i]!;
    if (p.i === q.i) return null;
    const wrong: Wrong = x.values.flatMap((v, k) =>
      digits(v) && digits(y.values[k]) && !near(val(v), val(y.values[k]!))
        ? ([
            [p.i, k, val(v)],
            [q.i, k, val(y.values[k]!)],
          ] as Wrong)
        : [],
    );
    if (!wrong.length) return null;
    [x.name, y.name] = [y.name, x.name];
    return { wrong };
  },
  "a row left out": (a) => {
    if (a.rows.length < 3) return null;
    const { i } = cellAt(a),
      [r] = a.rows.splice(i, 1);
    a.strong = a.strong.filter((s) => s !== r!.name);
    return { gone: r!.name };
  },
  "a name from another table": (a, p) => {
    if (a.rows.length < 3) return null;
    const { i } = cellAt(a),
      l = strangers(a, p);
    if (!l.length) return null;
    const n = pick(l);
    a.rows[i]!.name = n;
    return { name: [i, n] };
  },
};
/** Seen and let through, each for a reason: nothing in the material can tell them apart. */
const tally: Record<string, { caught: number; noted: number; theirs: number; missed: string[]; drawn: string[] }> = {},
  longest = { n: 0, t: "" };
for (const p of all) {
  const b = base.get(p.id)!;
  if (!b.plan || p.a.kind === "dates") continue;
  const inTable = b.plan.rows.every((r) => r.cells.every((c) => !c || !!c.place?.row));
  for (const [name, f] of Object.entries(FAULTS))
    for (let done = 0, tries = 0; done < (p.ours ? Math.ceil(TRIES / 2) : TRIES) && tries < TRIES * 8; tries++) {
      const a = structuredClone(p.a),
        w = f(a, p);
      if (!w || ((w.gone || w.name) && !inTable)) continue;
      done++;
      const r = copied(a, p.paper),
        ids = r.misses.map((m) => m.id),
        t = (tally[name] ??= { caught: 0, noted: 0, theirs: 0, missed: [], drawn: [] }),
        msg = again5(r);
      if (msg && size(msg) > longest.n) Object.assign(longest, { n: size(msg), t: msg });
      if (msg && size(msg) > PLOT_LIMITS.againWords) is(`${p.id}, ${name}: the second question fits in ninety words`, false, msg);
      const label = `${p.id}: ${w.wrong ? w.wrong.map(([i, j, v]) => `${a.rows[i]!.name}/${a.across[j] ?? ""}=${v}`).join(", ") : (w.gone ?? w.name![1])}`;
      if (w.wrong) {
        const hard = ids.includes("swap") || ids.includes("number") || !r.plan,
          soft = ids.includes("unsure");
        if (hard) t.caught++;
        else if (soft) t.noted++;
        else t.missed.push(label);
        if (hard && !msg) t.drawn.push(`${label} isn't asked about`);
        // Whatever was noticed, a number found to be wrong is never on the graph.
        if (hard && r.plan)
          for (const [i, j, v] of w.wrong) {
            const c = r.plan.rows[i]?.cells[j],
              said = r.misses.some(
                (m) =>
                  (m.id === "swap" || m.id === "number") &&
                  m.what.startsWith(`${a.rows[i]!.name}${a.across[j] && r.plan!.across.length ? `, ${a.across[j]}` : ""}:`),
              );
            if (c && said && near(Math.abs(c.v), Math.abs(v))) t.drawn.push(`${label} is drawn`);
          }
      } else if (w.gone) {
        const told = [...(r.plan?.leftOut ?? []), ...(r.ask?.title ?? []), ...(r.ask?.left ?? []), msg ?? ""].join(" / "),
          there = b.plan.rows.find((q) => alike(q.name, w.gone!) > 0.9)?.name ?? w.gone; // The person's own table has the rest and not this row: they left it out, not the model.
        const own = p.paper.grids.some((g) => {
          const held = new Set(g.cells.flat().flatMap((c) => cellNumbers(c, g.comma).map((x) => Math.abs(x.v)))),
            has = (v: string) => !digits(v) || held.has(Math.abs(val(v)));
          return a.rows.every((q) => q.values.every(has)) && !p.a.rows.find((q) => q.name === w.gone)!.values.some((v) => digits(v) && has(v));
        });
        if (r.plan ? told !== b.plan.leftOut.join(" / ") + " / " && told.length > 3 : !!msg) t.caught++;
        else if (own) t.theirs++;
        else t.missed.push(`${label} (${there})`);
      } else {
        const k = w.name![0];
        if (
          (ids.includes("name") && r.plan?.rows[k]?.name !== w.name![1]) ||
          r.misses.some((m) => m.id === "swap" && m.what.startsWith(w.name![1])) ||
          !r.plan
        )
          t.caught++;
        else if (ids.includes("unsure")) t.noted++;
        else t.missed.push(label);
      }
    }
}
for (const [name, t] of Object.entries(tally)) {
  const n = t.caught + t.noted + t.theirs + t.missed.length;
  console.log(
    `${name}: ${t.caught} of ${n} caught${t.noted ? `, ${t.noted} noted for the person to check` : ""}${t.theirs ? `, ${t.theirs} not in the person's own table either` : ""}${t.missed.length ? `, ${t.missed.length} let through: ${t.missed.join(" | ")}` : ""}`,
  );
  is(`${name}: none gets through unseen`, t.missed.length === 0, t.missed.join(" | "));
  is(`${name}: none is drawn once it is noticed, and each is asked about`, t.drawn.length === 0, t.drawn.slice(0, 5).join(" | "));
}
console.log(`The longest second question: ${longest.n} words. ${longest.t}`);
/* 3. The same numbers under other names. ------------------------------------------------------- */

const HARD = ["swap", "number", "name", "shape", "sign", "left"],
  named = (a: Ans, n: Named): Ans => {
    const old = a.rows.map((r) => r.name),
      names = n.rows ?? old,
      turn = (x: string) => names[old.indexOf(x)] ?? x;
    return {
      ...a,
      across: n.across ?? a.across,
      rows: a.rows.map((r, i) => ({ ...r, name: names[i]! })),
      strong: a.strong.map(turn),
      note: { ...a.note, on: turn(a.note.on), at: n.across?.[a.across.indexOf(a.note.at)] ?? a.note.at },
    };
  };
const paperFor = new Map(all.filter((p) => !p.ours).map((p) => [p.id, p.paper])),
  told = {
    true: 0,
    whole: 0,
    own: 0,
    noted: 0,
    refused: [] as string[],
    turned: 0,
    asked: 0,
    seen: 0,
    missed: [] as string[],
    false: 0,
    wrong: 0,
    off: 0,
    look: 0,
    through: [] as string[],
  };
for (const [id, sets] of Object.entries(NAMES48))
  for (const [k, n] of sets.entries()) {
    const a = named(HAIKU[id]!, n),
      paper = paperFor.get(id)!,
      r = copied(a, paper),
      ids = r.misses.map((m) => m.id),
      asked = !!r.ask && (r.ask.numbers.length > 0 || r.ask.names.length > 0 || r.ask.left.length > 0 || !!r.ask.shape);
    told.true++;
    if (!r.plan || asked) told.refused.push(`${id}.${k + 1}`);
    else if (ids.includes("name")) told.own++;
    else if (ids.includes("unsure")) told.noted++;
    else told.whole++;
    // Two of them exchanged: next to each other, where their numbers differ.
    const turn = (rows: string[], across: string[]) => {
        const x = copied(named(HAIKU[id]!, { rows, across }), paper),
          u = x.misses.map((m) => m.id);
        told.turned++;
        if (again5(x) && u.some((m) => HARD.includes(m))) told.asked++;
        else if (u.includes("unsure")) told.seen++;
        else told.missed.push(`${id}.${k + 1} ${n.rows ? rows : across}`);
      },
      other = <T,>(l: T[], i: number) => l.map((x, y) => (y === i ? l[i + 1]! : y === i + 1 ? l[i]! : x)),
      rows = a.rows.map((q) => q.name);
    if (n.rows)
      for (let i = 0; i + 1 < rows.length; i++)
        if (JSON.stringify(a.rows[i]!.values) !== JSON.stringify(a.rows[i + 1]!.values)) turn(other(rows, i), a.across);
    if (n.across)
      for (let j = 0; j + 1 < a.across.length; j++) if (a.rows.some((q) => q.values[j] !== q.values[j + 1])) turn(rows, other(a.across, j));
  }
for (const [id, sets] of Object.entries(FALSE48))
  for (const [k, n] of sets.entries()) {
    const r = copied(named(HAIKU[id]!, n), paperFor.get(id)!),
      was = new Set(base.get(id)!.misses.map((m) => m.what)),
      ids = r.misses.filter((m) => !was.has(m.what)).map((m) => m.id);
    told.false++;
    if (again5(r) && ids.some((m) => HARD.includes(m))) told.wrong++;
    else if (ids.includes("name")) told.off++;
    else if (ids.includes("unsure")) told.look++;
    else told.through.push(`${id}.${k + 1}`);
  }
console.log(
  `${told.true} other sets of true names: ${told.whole} pass, ${told.own} are put back in the source's own words, ${told.noted} are noted for the person to check, ${told.refused.length} asked again: ${told.refused.join(", ")}`,
);
console.log(
  `Two of them exchanged: ${told.asked} of ${told.turned} caught, ${told.seen} noted${told.missed.length ? `, ${told.missed.length} let through: ${told.missed.join(" | ")}` : ""}`,
);
console.log(
  `${told.false} sets of names that aren't true: ${told.wrong} asked again, ${told.off} mended from the source, ${told.look} noted${told.through.length ? `, ${told.through.length} let through: ${told.through.join(" | ")}` : ""}`,
);
// 11's "2003 to 2014" is a range nobody gave, and no table has another name for it. The other three say it in words the source never uses, where its table has
// names of its own: "Phone nearby" for the desk, "If evenly spaced" for the timetable, "Shortest rest (20 s)" for 20 s. What stands on a graph is the source's own.
is(
  "a true name is asked about only where it holds a range nobody gave, or words nobody wrote where the table has its own",
  told.refused.join() === "11.2,42.3,43.1,46.3",
  told.refused.join(),
);
is("true names exchanged are always seen", !told.missed.length, told.missed.join(" | "));
is("a name that isn't true is always seen", !told.through.length, told.through.join(" | "));

/* 4. Haiku's answers of the round before, to the same 48. --------------------------------------- */

/** Each of these asks for something a reader would miss, and none is refused for a number that is right. */
const ASKED: Record<string, RegExp> = {
    "07": /58\.9%|81\.3%/, // the shares of all four wards, over the rows of two
    "28": /Left out: R1 Spring head/, // two of nine places copied
    "41": /67%|78%/, // the shares of all the standards, over seven of them
    "44": /which of Model A and Model B your title means/,
    "45": /You gave one group/, // one share, and nothing to compare it with
  },
  NONE = ["09", "42", "66"]; // no number proves it, or a long file's view was asked for
const before: Record<string, Ans> = JSON.parse(readFileSync(join(here, "haiku48a.json"), "utf8"));
let passed = 0;
for (const p of all) {
  if (p.ours) continue;
  const r = copied(before[p.id]!, p.paper),
    msg = again5(r);
  if (NONE.includes(p.id)) {
    is(`${p.id}, the round before: no graph, and nothing asked`, !r.plan && !msg, JSON.stringify(r.misses));
    continue;
  }
  if (ASKED[p.id]) is(`${p.id}, the round before: asked about what is missing`, ASKED[p.id]!.test(msg ?? ""), msg ?? "nothing asked");
  else {
    is(`${p.id}, the round before: isn't asked again`, !!r.plan && !msg, `${msg} ${JSON.stringify(r.misses)}`);
    passed++;
  }
  is(`${p.id}, the round before: no number is called wrong`, !r.misses.some((m) => m.id === "swap" || m.id === "number"), JSON.stringify(r.misses));
}
console.log(
  `Haiku's 48 answers of the round before: ${passed} pass whole, ${Object.keys(ASKED).length} asked again (${Object.keys(ASKED).join(", ")}), ${NONE.length} without a graph (${NONE.join(", ")})`,
);

/* A word that only starts like a month isn't one. */
is("Marsh Lane isn't Market Lane", alike("Marsh Lane", "Market Lane") < 0.8, String(alike("Marsh Lane", "Market Lane")));
is("Marigold isn't March", alike("Marigold", "March") < 0.5, String(alike("Marigold", "March")));
is("Mar is March", alike("Mar", "March") > 0.9);
is("Sept is September", alike("Sept", "September") > 0.9);
end();
